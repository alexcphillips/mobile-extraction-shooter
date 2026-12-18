#!/usr/bin/env node
// Marks accounts as testers (packages/server/src/testers.ts): scripted players the rankings
// and the admin board leave out. scripts/raid-bench/server-bots.mjs marks each bot it signs
// up; run it by hand for any other test account. The game never sets the mark.
//
//   node scripts/mark-tester.mjs <username...> [--remote] [--off]
//     --remote: the live database (else the local dev one). --off: unmark.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Marks (or with on false, unmarks) the named accounts; throws if wrangler fails. */
export function markTesters(names, { remote = false, on = true } = {}) {
  for (const n of names) if (!/^[\w-]+$/.test(n)) throw new Error(`not a username: ${n}`);
  const list = names.map((n) => `'${n}'`).join(', ');
  const res = spawnSync(
    join(root, 'node_modules/.bin/wrangler'),
    [
      'd1',
      'execute',
      'mes',
      remote ? '--remote' : '--local',
      '--command',
      `UPDATE accounts SET tester = ${on ? 1 : 0} WHERE username IN (${list})`,
    ],
    { cwd: join(root, 'packages/server'), encoding: 'utf8' },
  );
  if (res.status !== 0) throw new Error(`wrangler failed:\n${res.stderr || res.stdout}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: o, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      remote: { type: 'boolean', default: false },
      off: { type: 'boolean', default: false },
    },
  });
  if (!positionals.length) {
    console.error('usage: node scripts/mark-tester.mjs <username...> [--remote] [--off]');
    process.exit(1);
  }
  markTesters(positionals, { remote: o.remote, on: !o.off });
  console.log(
    `${o.off ? 'unmarked' : 'marked'} ${positionals.join(', ')} as tester${positionals.length > 1 ? 's' : ''} (${o.remote ? 'live' : 'local'})`,
  );
}
