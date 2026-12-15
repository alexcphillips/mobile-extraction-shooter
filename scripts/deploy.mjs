// Deploys the Worker, tagged with the commit it's from ("-dirty" with uncommitted changes),
// so the admin board can say what's live. Run by `npm run deploy`.
import { execFileSync, spawnSync } from 'node:child_process';

// Dev powers stay in dev (T3): no ADMIN in the configs or commands, no dev code in the build.
const checked = spawnSync('node', [new URL('./prod-check.mjs', import.meta.url).pathname], {
  stdio: 'inherit',
});
if (checked.status !== 0) process.exit(checked.status ?? 1);

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const dirty = git('status', '--porcelain') ? '-dirty' : '';
const tag = `${git('rev-parse', '--short', 'HEAD')}${dirty}`;
const message = git('log', '-1', '--format=%s').slice(0, 90);
const { status } = spawnSync('wrangler', ['deploy', '--tag', tag, '--message', message], {
  stdio: 'inherit',
});
process.exit(status ?? 1);
