import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/*
 * Dev powers stay in dev (docs/coop.md T3): scripts/prod-check.mjs, which every deploy
 * runs, passes the real configs and refuses ADMIN set for a deploy or dev code in a build.
 */
const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const SCRIPT = join(ROOT, 'scripts/prod-check.mjs');
const FILES = [
  'package.json',
  'packages/server/package.json',
  'packages/raid/package.json',
  'packages/server/wrangler.jsonc',
  'packages/raid/wrangler.jsonc',
  'scripts/deploy.mjs',
];

/** A copy of the files it checks, with a clean build, changed by edit. */
function repo(edit: (dir: string) => void = () => {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'prod-check-'));
  for (const f of FILES) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    cpSync(join(ROOT, f), join(dir, f));
  }
  mkdirSync(join(dir, 'packages/client/dist/assets'), { recursive: true });
  writeFileSync(join(dir, 'packages/client/dist/assets/index.js'), 'console.log("game")');
  edit(dir);
  return dir;
}

/** The check's output, and whether it passed. */
function check(dir: string): { ok: boolean; out: string } {
  try {
    return { ok: true, out: execFileSync('node', [SCRIPT, '--root', dir], { encoding: 'utf8' }) };
  } catch (err) {
    return { ok: false, out: String((err as { stderr?: string }).stderr) };
  }
}

const rewrite = (dir: string, file: string, fn: (text: string) => string) =>
  writeFileSync(join(dir, file), fn(readFileSync(join(dir, file), 'utf8')));

describe('prod-check (T3)', () => {
  it('passes the configs and deploy commands as they are', () => {
    expect(check(repo())).toMatchObject({ ok: true });
  });

  it('refuses ADMIN in a Worker config, an environment, or a deploy command', () => {
    const vars = check(
      repo((d) =>
        rewrite(d, 'packages/server/wrangler.jsonc', (t) =>
          t.replace('"observability"', '"vars": { "ADMIN": "1" },\n  "observability"'),
        ),
      ),
    );
    expect(vars.ok).toBe(false);
    expect(vars.out).toMatch(/server\/wrangler.jsonc sets ADMIN/);
    const env = check(
      repo((d) =>
        rewrite(d, 'packages/raid/wrangler.jsonc', (t) =>
          t.replace(
            '"observability"',
            '"env": { "live": { "vars": { "ADMIN": "1" } } },\n  "observability"',
          ),
        ),
      ),
    );
    expect(env.out).toMatch(/raid\/wrangler.jsonc sets ADMIN/);
    const cmd = check(
      repo((d) =>
        rewrite(d, 'packages/raid/package.json', (t) =>
          t.replace('wrangler deploy"', 'wrangler deploy --var ADMIN:1"'),
        ),
      ),
    );
    expect(cmd.out).toMatch(/raid\/package.json deploys with ADMIN/);
  });

  it('refuses a client built from other shared code than the raid server deployed (C30)', () => {
    const note = (d: string, build: string) =>
      writeFileSync(join(d, 'packages/raid/.deployed-build'), build);
    const client = (d: string, build: string) =>
      writeFileSync(join(d, 'packages/client/dist/assets/index.js'), `const b="${build}"`);
    // No raid deploy noted yet: nothing to hold it to.
    expect(check(repo((d) => client(d, 'aaaaaaaaaaaa'))).ok).toBe(true);
    const same = check(
      repo((d) => {
        note(d, 'aaaaaaaaaaaa');
        client(d, 'aaaaaaaaaaaa');
      }),
    );
    expect(same.ok).toBe(true);
    const other = check(
      repo((d) => {
        note(d, 'aaaaaaaaaaaa');
        client(d, 'bbbbbbbbbbbb');
      }),
    );
    expect(other.ok).toBe(false);
    expect(other.out).toMatch(/deploy:all/);
  });

  it('refuses a build with the cheats or an editor in it', () => {
    const dev = check(
      repo((d) =>
        writeFileSync(
          join(d, 'packages/client/dist/assets/admin.js'),
          'localStorage.getItem("mes.adminCheats")',
        ),
      ),
    );
    expect(dev.ok).toBe(false);
    expect(dev.out).toMatch(/dev-only "mes.adminCheats"/);
  });
});
