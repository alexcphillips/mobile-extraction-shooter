// The user's standing rules that a script can check (TL-2), so a session can't break one by
// not knowing it. Each check is a function run on a broken copy, which it must catch, and
// on the real content or scripts, which must pass. check.mjs runs these with the other
// content rules (loot-rules, filing-cabinets) whenever content or a script changes. Rules
// that need judgment (a room's identity, circulation) stay in the docs.
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { writePrefabs } from './prefab-writer.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

/** Every file under a folder, as paths from the repo root. */
function files(dir, keep) {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) {
        if (e.name !== 'node_modules') walk(p);
      } else if (keep(e.name)) out.push(relative(ROOT, p));
    }
  };
  walk(resolve(ROOT, dir));
  return out.sort();
}

// ---- No churches, chapels, steeples or schools anywhere in the game (the user's calls).
const BANNED = /church|chapel|steeple|cathedral|school|classroom/i;

/** Each id, name, text or key in these content files that names a banned place. */
export function bannedPlaces(docs) {
  const bad = [];
  const walk = (file, at, v) => {
    if (typeof v === 'string') {
      if (BANNED.test(v)) bad.push(`${file} ${at}: ${v.slice(0, 60)}`);
    } else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v)) {
        if (!Array.isArray(v) && BANNED.test(k)) bad.push(`${file} ${at}.${k}`);
        walk(file, `${at}.${k}`, x);
      }
  };
  for (const [file, doc] of Object.entries(docs)) {
    if (BANNED.test(file)) bad.push(file);
    walk(file, '', doc);
  }
  return bad;
}

describe('no churches or schools', () => {
  it('finds one in a prefab id, a name, a quest text or a key', () => {
    const broken = {
      'content/prefabs/chapel-pew.json': { id: 'chapel-pew', name: 'Pew' },
      'content/quests/q.json': { id: 'q', text: 'Meet them behind the old School.' },
      'content/maps/m.json': { id: 'm', colors: { steeple: '#fff' } },
      'content/items/x.json': { id: 'x', name: 'Schooner model' },
    };
    expect(bannedPlaces(broken)).toEqual([
      'content/prefabs/chapel-pew.json',
      'content/prefabs/chapel-pew.json .id: chapel-pew',
      'content/quests/q.json .text: Meet them behind the old School.',
      'content/maps/m.json .colors.steeple',
    ]);
  });

  it('content names none', () => {
    const docs = {};
    for (const f of files('content', (n) => n.endsWith('.json')))
      docs[f] = JSON.parse(readFileSync(resolve(ROOT, f), 'utf8'));
    expect(bannedPlaces(docs)).toEqual([]);
  });
});

// ---- A desk and its chair face each other (the user's notes on the bank, 2026-12-29).

/** The side its user sits at, as a yaw from the desk's own +z: where its drawers and kneehole are. */
const SITS = { desk: 0, 'metal-desk': 0, 'executive-desk': 180, 'console-bank': 0, 'reception-desk': 180 };
const DESK_REACH = 2.2;

/** Office chairs at a desk that stand on its wrong side, or turn their back or side on it. */
export function backwardsChairs(nodes) {
  const all = [];
  const walk = (list, at, yaw) => {
    const [c, s] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180)];
    for (const n of list) {
      if (n.type !== 'group' && n.type !== 'prefab') continue;
      const [x, y, z] = n.pos ?? [0, 0, 0];
      const p = [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
      const t = yaw + (n.yaw ?? 0);
      if (n.type === 'group') walk(n.nodes, p, t);
      else all.push({ id: n.id ?? n.prefab, prefab: n.prefab, p, yaw: t });
    }
  };
  walk(nodes, [0, 0, 0], 0);
  const desks = all.filter((n) => n.prefab in SITS);
  const dir = (deg) => [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
  const bad = [];
  for (const chair of all.filter((n) => n.prefab === 'office-chair')) {
    const far = (d) => Math.hypot(...chair.p.map((v, i) => v - d.p[i]));
    const desk = desks
      .filter((d) => Math.abs(d.p[1] - chair.p[1]) < 0.5 && far(d) < DESK_REACH)
      .sort((a, b) => far(a) - far(b))[0];
    if (!desk) continue;
    const f = dir(desk.yaw + SITS[desk.prefab]);
    const look = dir(chair.yaw);
    const side = (chair.p[0] - desk.p[0]) * f[0] + (chair.p[2] - desk.p[2]) * f[1];
    if (side < 0.2) bad.push(`${chair.id}: on the wrong side of ${desk.id}`);
    else if (look[0] * f[0] + look[1] * f[1] > -0.3) bad.push(`${chair.id}: turned from ${desk.id}`);
  }
  return bad;
}

describe('a desk and its chair face each other', () => {
  const at = (prefab, z, yaw) => ({ type: 'prefab', prefab, id: prefab, pos: [0, 0, z], yaw });
  it('finds a chair turned away and a desk turned round', () => {
    expect(backwardsChairs([at('metal-desk', 0, 0), at('office-chair', 0.9, 180)])).toEqual([]);
    expect(backwardsChairs([at('metal-desk', 0, 0), at('office-chair', 0.9, 0)])).toHaveLength(1);
    expect(backwardsChairs([at('metal-desk', 0, 180), at('office-chair', 0.9, 180)])).toHaveLength(1);
    expect(backwardsChairs([at('executive-desk', 0, 0), at('office-chair', -1.3, 0)])).toEqual([]);
  });
  for (const f of files('content/maps', (n) => n.endsWith('.json')))
    it(`${f} has none`, () => {
      expect(backwardsChairs(JSON.parse(readFileSync(resolve(ROOT, f), 'utf8')).nodes)).toEqual([]);
    });
});

// ---- No prefab written over an existing id (the user's rule): scripts write prefabs only
// through mapkit/prefab-writer.mjs, which refuses an id that isn't theirs.

/** Scripts that write files and name the prefab folder, but only read prefabs or fix the
 * ones they read in place; a script added here must never make a new prefab. */
const NOT_NEW_PREFABS = {
  'scripts/coplanar-faces.mjs': 'pulls faces back in the prefabs it read',
  'scripts/prefab-flicker.mjs': 'pulls faces back in the prefabs it read',
  'scripts/loot-report.mjs': 'reads prefabs, writes a report',
  'scripts/map-report.mjs': 'reads prefabs, writes pictures',
  'scripts/raid-assets.mjs': 'reads prefabs, writes the raid server assets',
  'scripts/light-bake.mjs': 'reads prefabs, writes the baked light files',
  'scripts/replay-kit.mjs': 'reads prefabs to draw the maps, writes them into replay kits',
  'scripts/bot-raids/run.mjs': 'reads prefabs, writes its cache and heat maps',
  'scripts/raid-bench/bench.mjs': 'reads prefabs, writes its cache',
  'scripts/raid-spike/prep.mjs': 'reads prefabs, writes its assets',
  'scripts/perf-report.mjs': 'reads prefabs, writes its report',
  'scripts/draw-budget.mjs': 'reads prefabs to draw the maps, writes its report',
};

/** Scripts (path → source) that could write a prefab without the writer. */
export function unguardedWriters(sources) {
  return Object.entries(sources)
    .filter(
      ([path, text]) =>
        !path.endsWith('mapkit/prefab-writer.mjs') &&
        !NOT_NEW_PREFABS[path] &&
        /\bwrite(File|FileSync|Json)\s*\(/.test(text) &&
        /content\/prefabs|['"`/]prefabs['"`/]/.test(text),
    )
    .map(([path]) => path);
}

describe('no prefab written over another', () => {
  it('the writer refuses an id it does not own, unless told to replace it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'prefabs-'));
    const repoOwners = join(dir, 'owners.json');
    const localOwners = join(dir, 'local.json');
    writeFileSync(join(dir, 'display-case.json'), '{"id":"display-case","name":"Display case"}');
    const as = (by, extra = {}) => ({ by, dir, repoOwners, localOwners, ...extra });
    const port = resolve(ROOT, 'scripts/port-x.mjs');
    const calder = resolve(ROOT, 'scripts/calder-x.mjs');
    const p = (id, name) => ({ formatVersion: 3, id, name, nodes: [] });

    await expect(writePrefabs(p('display-case', 'Case'), as(calder))).rejects.toThrow(
      /display-case.json exists \("Display case"\)/,
    );
    // nothing of a refused batch is written
    await expect(
      writePrefabs([p('shop-case', 'Case'), p('display-case', 'Case')], as(calder)),
    ).rejects.toThrow();
    expect(readdirSync(dir)).not.toContain('shop-case.json');
    // a new id is the writer's to re-run; another script still may not
    await writePrefabs(p('shop-case', 'Case'), as(calder));
    await writePrefabs(p('shop-case', 'Case 2'), as(calder));
    await expect(writePrefabs(p('shop-case', 'Mine'), as(port))).rejects.toThrow(/calder-x/);
    expect(JSON.parse(readFileSync(repoOwners, 'utf8'))).toEqual({
      'shop-case': 'scripts/calder-x.mjs',
    });
    // replace edits on purpose, and leaves the owner as it was
    await writePrefabs(p('display-case', 'Case'), as(calder, { replace: true }));
    await writePrefabs(p('shop-case', 'Mine'), as(port, { replace: true }));
    expect(JSON.parse(readFileSync(repoOwners, 'utf8'))).toEqual({
      'shop-case': 'scripts/calder-x.mjs',
    });
    // a scratchpad generator's ownership stays out of the repo
    await writePrefabs(p('pad-thing', 'Thing'), as(join(tmpdir(), 'gen.py')));
    expect(Object.keys(JSON.parse(readFileSync(localOwners, 'utf8')))).toEqual(['pad-thing']);
  });

  it('finds a script writing prefab files itself', () => {
    const broken = {
      'scripts/calder-case.mjs':
        'writeFileSync(new URL(`../content/prefabs/${p.id}.json`, import.meta.url), s);',
      'scripts/guard-booth.mjs': 'await writePrefabs([booth], { by: import.meta.url });',
      'scripts/prefab-flicker.mjs': "writeFileSync(resolve(DIR, 'prefabs', f), s);",
    };
    expect(unguardedWriters(broken)).toEqual(['scripts/calder-case.mjs']);
  });

  it('every script writes prefabs through the writer', () => {
    const sources = {};
    for (const f of files('scripts', (n) => /\.(mjs|ts)$/.test(n) && !/\.test\./.test(n)))
      sources[f] = readFileSync(resolve(ROOT, f), 'utf8');
    expect(unguardedWriters(sources)).toEqual([]);
  });
});
