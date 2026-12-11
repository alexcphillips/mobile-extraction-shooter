// Deploys the Worker, tagged with the commit it's from ("-dirty" with uncommitted changes),
// so the admin board can say what's live. Run by `npm run deploy`.
import { execFileSync, spawnSync } from 'node:child_process';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const dirty = git('status', '--porcelain') ? '-dirty' : '';
const tag = `${git('rev-parse', '--short', 'HEAD')}${dirty}`;
const message = git('log', '-1', '--format=%s').slice(0, 90);
const { status } = spawnSync('wrangler', ['deploy', '--tag', tag, '--message', message], {
  stdio: 'inherit',
});
process.exit(status ?? 1);
