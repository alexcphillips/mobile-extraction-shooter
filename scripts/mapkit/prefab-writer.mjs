// Writes prefabs into content/prefabs without writing over one made elsewhere (the user's
// rule: a Calder script once wrote its own display case over Port's). A new id is written
// and recorded as the writing script's; an existing id is written only by the script that
// owns it, or with `replace` for a deliberate edit. Owners in the repo's scripts are kept in
// prefab-owners.json beside this file; scratchpad generators' owners are kept in
// node_modules/.cache, since their paths last only a session. Every script that writes a
// prefab goes through here (standing-rules.test.mjs); the CLI is scripts/write-prefab.mjs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { writeJson } from './generated.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
export const PREFAB_DIR = resolve(ROOT, 'content/prefabs');
export const REPO_OWNERS = resolve(import.meta.dirname, 'prefab-owners.json');
export const LOCAL_OWNERS = resolve(ROOT, 'node_modules/.cache/prefab-writer/owners.json');

const readOwners = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});

/** A script's owner key: its path from the repo root inside the repo, else its full path. */
export function ownerKey(by) {
  const abs = resolve(by.startsWith('file:') ? new URL(by).pathname : by);
  const rel = relative(ROOT, abs);
  return rel.startsWith('..') ? abs : rel;
}

/**
 * Why `by` may not write prefab `id`, or null if it may: a new id, the owner's own, or
 * `replace` (an edit made on purpose).
 */
export function refusal(id, by, { dir = PREFAB_DIR, owners, replace = false } = {}) {
  const file = resolve(dir, `${id}.json`);
  if (replace || !existsSync(file)) return null;
  const owner = owners[id];
  if (owner === ownerKey(by)) return null;
  let name = '';
  try {
    name = JSON.parse(readFileSync(file, 'utf8')).name ?? '';
  } catch {
    // an unreadable file is still someone's
  }
  return (
    `content/prefabs/${id}.json exists${name ? ` ("${name}")` : ''} and is ` +
    `${owner ? `${owner}'s` : 'not made by this script'}: pick a new id, or pass replace ` +
    `to edit it on purpose`
  );
}

/**
 * Write prefabs as the script `by` (its path or import.meta.url). Checks them all before
 * writing any, so a refused one leaves the rest unwritten too. Returns the files written.
 */
export async function writePrefabs(
  prefabs,
  {
    by,
    replace = false,
    dryRun = false,
    dir = PREFAB_DIR,
    repoOwners = REPO_OWNERS,
    localOwners = LOCAL_OWNERS,
  },
) {
  if (!by) throw new Error('writePrefabs: say which script writes (by)');
  const list = Array.isArray(prefabs) ? prefabs : [prefabs];
  const key = ownerKey(by);
  const inRepo = !key.startsWith('/');
  const ownersFile = inRepo ? repoOwners : localOwners;
  const owners = { ...readOwners(localOwners), ...readOwners(repoOwners) };
  const bad = [];
  for (const p of list) {
    if (!p?.id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id)) bad.push(`bad prefab id ${p?.id}`);
    else {
      const why = refusal(p.id, by, { dir, owners, replace });
      if (why) bad.push(why);
    }
  }
  if (bad.length) throw new Error(bad.join('\n'));
  if (dryRun) return list.map((p) => resolve(dir, `${p.id}.json`));
  const mine = readOwners(ownersFile);
  const written = [];
  for (const p of list) {
    const file = resolve(dir, `${p.id}.json`);
    // replace edits someone's prefab: it stays theirs, or nobody's
    if (!existsSync(file) || mine[p.id] === key) mine[p.id] = key;
    await writeJson(file, p);
    written.push(file);
  }
  const sorted = Object.fromEntries(Object.entries(mine).sort(([a], [b]) => a.localeCompare(b)));
  mkdirSync(dirname(ownersFile), { recursive: true });
  writeFileSync(ownersFile, `${JSON.stringify(sorted, null, 2)}\n`);
  return written;
}
