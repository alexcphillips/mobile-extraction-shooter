// Dev powers stay in dev (docs/coop.md T3): checks what's about to be deployed. The admin
// routes, free repairs, keep-gear and dev maps need ADMIN on the Worker, which only
// `wrangler dev` sets; cheats and editors need a dev build. So: neither Worker's config nor
// a deploy command sets ADMIN, and the built client holds none of the dev-only code.
// Usage: node scripts/prod-check.mjs [--configs] [--next] [--dist packages/client/dist] [--root <dir>]
//   --configs: the configs and deploy commands only (no build needed).
//   --next: before the raid server's deploy, so the client is held to the shared code it will
//     go out with (this tree's), not to the one deployed last.
//   --root: another copy of the repo to check (its tests use one).
// It also holds the client's build to the raid server's (docs/coop.md C30): a client built
// from other shared code than the raid server last deployed from here would be told to
// reload by every raid, for ever, so that deploy is refused: deploy both (deploy:all).
// Exits 1 with what's wrong. scripts/deploy.mjs runs it before every deploy.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { sharedBuild } from './shared-build.mjs';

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

/** Where the raid package's postdeploy notes the shared code it deployed (shared-build.mjs). */
export const DEPLOYED_BUILD = 'packages/raid/.deployed-build';

/**
 * What's wrong between the client build in dir and the raid server last deployed from this
 * copy of the repo: nothing if they're built from the same shared code, or if no raid
 * deploy has been noted yet (then it only says so). With next, the shared code the raid
 * server is about to go out with is what counts.
 */
export function checkBuilds(root, dir, next) {
  const file = join(root, DEPLOYED_BUILD);
  if (!next && !existsSync(file)) {
    console.log(
      'prod-check: no raid server deploy noted yet, so the client build is not held to one',
    );
    return [];
  }
  const deployed = next ?? readFileSync(file, 'utf8').trim();
  if (!deployed || !existsSync(dir)) return [];
  let found = false;
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const path = join(d, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.js') && readFileSync(path, 'utf8').includes(deployed)) found = true;
    }
  };
  walk(dir);
  if (!found && next)
    return [
      `the client build isn't from the shared code here now (${next}): it changed since. Run npm run deploy:all again`,
    ];
  return found
    ? []
    : [
        `the client is built from other shared code than the raid server last deployed (${deployed}): every raid would tell it to reload. Deploy both: npm run deploy:all`,
      ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: o } = parseArgs({
    options: {
      configs: { type: 'boolean' },
      next: { type: 'boolean' },
      dist: { type: 'string' },
      root: { type: 'string' },
    },
  });
  const root = o.root ? resolve(o.root) : ROOT;
  const problems = [
    ...checkConfigs(root),
    ...(o.configs ? [] : checkBundle(resolve(root, o.dist ?? 'packages/client/dist'))),
    ...(o.configs
      ? []
      : checkBuilds(
          root,
          resolve(root, o.dist ?? 'packages/client/dist'),
          o.next ? sharedBuild() : undefined,
        )),
  ];
  for (const p of problems) console.error(`prod-check: ${p}`);
  if (problems.length) process.exit(1);
  console.log(
    `prod-check: no dev powers in ${o.configs ? 'the configs' : 'the configs or the build'}`,
  );
}
