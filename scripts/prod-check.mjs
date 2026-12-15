// Dev powers stay in dev (docs/coop.md T3): checks what's about to be deployed. The admin
// routes, free repairs, keep-gear and dev maps need ADMIN on the Worker, which only
// `wrangler dev` sets; cheats and editors need a dev build. So: neither Worker's config nor
// a deploy command sets ADMIN, and the built client holds none of the dev-only code.
// Usage: node scripts/prod-check.mjs [--configs] [--dist packages/client/dist] [--root <dir>]
//   --configs: the configs and deploy commands only (no build needed).
//   --root: another copy of the repo to check (its tests use one).
// Exits 1 with what's wrong. scripts/deploy.mjs runs it before every deploy.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** The Workers' configs, and the files whose commands deploy them. */
const CONFIGS = ['packages/server/wrangler.jsonc', 'packages/raid/wrangler.jsonc'];
const DEPLOYERS = [
  'package.json',
  'packages/server/package.json',
  'packages/raid/package.json',
  'scripts/deploy.mjs',
];

/**
 * Strings only dev-only code has: the cheats' storage key (admin-cheats.ts; a production
 * build never reads it) and the editors' own names.
 */
const DEV_ONLY = ['mes.adminCheats', 'loot-editor', 'quest-editor', 'item-editor', 'prefab-sheet'];

/** A wrangler.jsonc as JSON: comments and trailing commas out. */
function jsonc(text) {
  return JSON.parse(text.replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1'));
}

/** What's wrong with the configs and deploy commands, one line each. */
export function checkConfigs(root = ROOT) {
  const out = [];
  for (const file of CONFIGS) {
    const config = jsonc(readFileSync(join(root, file), 'utf8'));
    // Top level and every environment's own vars.
    const all = [config, ...Object.values(config.env ?? {})];
    for (const c of all) if (c.vars && 'ADMIN' in c.vars) out.push(`${file} sets ADMIN in vars`);
  }
  for (const file of DEPLOYERS) {
    const text = readFileSync(join(root, file), 'utf8');
    const lines = file.endsWith('.json')
      ? Object.entries(JSON.parse(text).scripts ?? {})
          .filter(([name]) => name.includes('deploy'))
          .map(([name, cmd]) => `${name}: ${cmd}`)
      : text.split('\n').filter((l) => !l.trim().startsWith('//'));
    for (const l of lines)
      if (/\bADMIN\b(?!_USERS)|--var\b/.test(l))
        out.push(`${file} deploys with ADMIN: ${l.trim()}`);
  }
  return out;
}

/** What's wrong with a production client build in dir, one line each. */
export function checkBundle(dir) {
  if (!existsSync(dir)) return [`no build at ${dir}: build the client first`];
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const path = join(d, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(js|html)$/.test(name)) {
        const text = readFileSync(path, 'utf8');
        for (const s of DEV_ONLY) if (text.includes(s)) out.push(`${path} has dev-only "${s}"`);
      }
    }
  };
  walk(dir);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: o } = parseArgs({
    options: { configs: { type: 'boolean' }, dist: { type: 'string' }, root: { type: 'string' } },
  });
  const root = o.root ? resolve(o.root) : ROOT;
  const problems = [
    ...checkConfigs(root),
    ...(o.configs ? [] : checkBundle(resolve(root, o.dist ?? 'packages/client/dist'))),
  ];
  for (const p of problems) console.error(`prod-check: ${p}`);
  if (problems.length) process.exit(1);
  console.log(
    `prod-check: no dev powers in ${o.configs ? 'the configs' : 'the configs or the build'}`,
  );
}
