#!/usr/bin/env node
// The admin board, on this machine only (`npm run admin`): players, their stashes, raids
// and maps, read and changed straight in the database, live or local. The deployed game
// has nothing of it. The live database is reached with this machine's wrangler sign-in.
//
//   node scripts/admin.mjs [--open] [--port 5190] [--local-data <dir>] [--game <url>]
//
// --local-data uses another copy of wrangler's local state (.wrangler/state/v3). What's
// changed is logged, with what it replaced (for Undo), in .admin/log.jsonl.
import { execFile } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { createServer } from 'vite';
import { getPlatformProxy, unstable_readConfig } from 'wrangler';
import { mapIndex } from '../packages/client/map-index.mjs';
import bundleContent from './bundle-content.mjs';
import { keptKit } from './replay-kit.mjs';

const { values: flags } = parseArgs({
  options: {
    open: { type: 'boolean', default: false },
    port: { type: 'string', default: '5190' },
    'local-data': { type: 'string' },
    game: {
      type: 'string',
      default: 'https://mobile-extraction-shooter.alexphillipsdev.workers.dev',
    },
  },
});

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const client = join(root, 'packages/client');
const server = join(root, 'packages/server');
const port = Number(flags.port);
const exec = promisify(execFile);
const git = async (...args) => (await exec('git', args, { cwd: root })).stdout.trim();
const wrangler = async (...args) =>
  (
    await exec(join(root, 'node_modules/.bin/wrangler'), args, {
      cwd: server,
      maxBuffer: 1e8,
      timeout: 30_000,
    })
  ).stdout;

// ---------------------------------------------------------------------------------------
// The log of changes.

const logDir = join(root, '.admin');
const logFile = join(logDir, 'log.jsonl');
mkdirSync(logDir, { recursive: true });
const records = existsSync(logFile)
  ? readFileSync(logFile, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
  : [];
const log = {
  all: () => records,
  add(e) {
    records.push(e);
    appendFileSync(logFile, `${JSON.stringify(e)}\n`, { mode: 0o600 });
  },
};

// ---------------------------------------------------------------------------------------
// The databases, each opened when first asked for.

const config = unstable_readConfig({ config: join(server, 'wrangler.jsonc') });
const temp = mkdtempSync(join(tmpdir(), 'mes-admin-'));
const proxies = [];

async function openDb(place) {
  const file = join(temp, `${place}.json`);
  const { binding, database_name, database_id } = config.d1_databases[0];
  writeFileSync(
    file,
    JSON.stringify({
      name: 'mes-admin',
      compatibility_date: config.compatibility_date,
      d1_databases: [
        { binding, database_name, database_id, ...(place === 'live' && { remote: true }) },
      ],
    }),
  );
  const proxy = await getPlatformProxy({
    configPath: file,
    envFiles: [],
    persist: { path: flags['local-data'] ?? join(server, '.wrangler/state/v3') },
    remoteBindings: place === 'live',
  });
  proxies.push(proxy);
  return proxy.env[binding];
}

let uncommitted = new Set();
async function readUncommitted() {
  const out = await git('status', '--porcelain', '--untracked-files=all', '--', 'content/items');
  uncommitted = new Set([...out.matchAll(/content\/items\/([^/\s"]+)\.json/g)].map((m) => m[1]));
}

const places = new Map();
function place(name) {
  let p = places.get(name);
  if (!p) {
    p = (async () => {
      const db = await openDb(name);
      const { makeBoard } = await vite.ssrLoadModule(join(server, 'src/board.ts'));
      const unreleased = name === 'live' ? (item) => uncommitted.has(item) : undefined;
      return { db, app: makeBoard({ db, place: name, log, unreleased }) };
    })();
    places.set(name, p);
    // A failure (no connection, signed out) is tried again next time.
    p.catch(() => places.delete(name));
  }
  return p;
}

// ---------------------------------------------------------------------------------------
// How the live game is.

/** A check that passes with what `fn` says, or fails with what it throws. */
async function check(name, fn) {
  try {
    const said = await fn();
    return { name, state: 'good', ...(typeof said === 'string' ? { says: said } : said) };
  } catch (err) {
    return { name, state: 'bad', says: err.message.split('\n')[0] };
  }
}

async function fetchTimed(path) {
  const t = performance.now();
  const res = await fetch(`${flags.game}${path}`, { signal: AbortSignal.timeout(10_000) });
  const text = await res.text();
  if (!res.ok) throw new Error(`it answered ${res.status}`);
  return { text, ms: Math.round(performance.now() - t) };
}

const slow = (ms, limit) => ({ state: ms > limit ? 'warn' : 'good', says: `answers in ${ms} ms` });

async function health(name) {
  const { PROTOCOL_VERSION } = await vite.ssrLoadModule(join(root, 'packages/shared/src/index.ts'));
  const inDb = [
    check('Database', async () => {
      const { db } = await place(name);
      const t = performance.now();
      await db.prepare('SELECT 1').first();
      return slow(Math.round(performance.now() - t), 1500);
    }),
    check('Migrations', async () => {
      const { db } = await place(name);
      const { results } = await db.prepare('SELECT name FROM d1_migrations').all();
      const done = new Set(results.map((r) => r.name));
      const left = readdirSync(join(server, 'migrations')).filter(
        (f) => f.endsWith('.sql') && !done.has(f),
      );
      return left.length
        ? {
            state: 'warn',
            says: `${left.length} waiting for ${name === 'live' ? 'a deploy' : 'npm run db:migrate -w @mes/server'}`,
          }
        : 'up to date';
    }),
  ];
  const overWeb =
    name === 'live'
      ? [
          check('Game page', async () => slow((await fetchTimed('/')).ms, 2000)),
          check('Server', async () => {
            const { text, ms } = await fetchTimed('/api/hello');
            const { protocolVersion } = JSON.parse(text);
            return protocolVersion === PROTOCOL_VERSION
              ? slow(ms, 2000)
              : { state: 'warn', says: `protocol ${protocolVersion}, ${PROTOCOL_VERSION} here` };
          }),
        ]
      : [];
  return { checks: await Promise.all([...overWeb, ...inDb]), at: Date.now() };
}

/** What's deployed: the latest deployment, and the commit `npm run deploy` tagged it with. */
async function readDeploy() {
  const list = JSON.parse(await wrangler('deployments', 'list', '--json'));
  const last = list.sort((a, b) => a.created_on.localeCompare(b.created_on)).at(-1);
  if (!last) return null;
  const id = last.versions[0].version_id;
  const version = JSON.parse(await wrangler('versions', 'view', id, '--json'));
  const at = Date.parse(last.created_on);
  const tag = version.annotations?.['workers/tag'] ?? '';
  const tagged = /^([0-9a-f]{7,40})(-dirty)?$/.exec(tag);
  // Deployed before deploys were tagged: the last commit by then, most likely.
  const hash =
    tagged?.[1] ?? (await git('log', '-1', '--format=%h', `--before=${last.created_on}`));
  let commit = null;
  let behind = null;
  try {
    const subject = await git('log', '-1', '--format=%s', hash);
    commit = { hash, subject, guess: !tagged, dirty: !!tagged?.[2] };
    behind = Number(await git('rev-list', '--count', `${hash}..HEAD`));
  } catch {
    // A commit this checkout doesn't have.
    if (hash)
      commit = { hash, subject: 'not in this checkout', guess: false, dirty: !!tagged?.[2] };
  }
  return { at, version: id, commit, behind };
}

// Wrangler takes a few seconds, so it's asked at most once a minute.
let deploy = null;
function deployInfo(fresh) {
  if (!deploy || fresh || Date.now() - deploy.asked > 60_000) {
    deploy = { asked: Date.now(), info: readDeploy() };
    deploy.info.catch(() => (deploy = null));
  }
  return deploy.info;
}

// ---------------------------------------------------------------------------------------
// The web server: Vite for the page, and /board/<place>/... for the rest.

function json(res, status, value) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(value));
}

async function readBody(req) {
  const parts = [];
  for await (const part of req) parts.push(part);
  return Buffer.concat(parts);
}

async function answer(req, res) {
  // Only pages from this server: not another site's (its Origin, or a name made to point
  // here), nor one that forgot the header, which other sites can't send unasked.
  const hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
  const origin = req.headers.origin;
  if (
    !hosts.includes(req.headers.host) ||
    (origin && !hosts.some((h) => origin === `http://${h}`)) ||
    req.headers['x-board'] !== '1'
  )
    return json(res, 403, { message: 'only from the board itself' });

  const url = new URL(req.url, 'http://localhost');
  const [name, ...rest] = url.pathname.slice(1).split('/');
  if (name === 'deploy') return json(res, 200, await deployInfo(url.searchParams.has('fresh')));
  // What a recording is replayed on (docs/features/replays.md): /replay-kit/<build>/<when
  // it was recorded> says which build there is for it, and with /<file> gives a file of it:
  // the kit kept of that build (its sim.mjs too), else the raid server's assets as they are
  // on this machine now.
  if (name === 'replay-kit') {
    const [build, at, ...names] = rest;
    const kit = keptKit(build, Number(at));
    const assets = kit ? join(kit.dir, 'assets') : join(root, 'packages/raid/assets');
    if (!names.length)
      return json(res, 200, {
        kit: kit?.dir ?? null,
        build: readFileSync(join(assets, 'build.txt'), 'utf8').trim(),
      });
    const file = names.join('/');
    const path = kit && file === 'sim.mjs' ? join(kit.dir, file) : join(assets, file);
    if (!/^[\w.-]+$/.test(file) || !existsSync(path))
      return json(res, 404, { message: `no raid asset ${file}: run node scripts/raid-assets.mjs` });
    res.statusCode = 200;
    res.setHeader('content-type', 'application/octet-stream');
    return res.end(readFileSync(path));
  }
  if (name !== 'live' && name !== 'local') return json(res, 404, { message: 'no such place' });
  if (rest[0] === 'health') return json(res, 200, await health(name));
  if (req.method === 'POST') await readUncommitted();
  const { app } = await place(name);
  const reply = await app.fetch(
    new Request(`http://board/${rest.join('/')}${url.search}`, {
      method: req.method,
      ...(req.method === 'POST' && { body: await readBody(req) }),
    }),
  );
  res.statusCode = reply.status;
  res.setHeader('content-type', reply.headers.get('content-type') ?? 'application/json');
  res.end(Buffer.from(await reply.arrayBuffer()));
}

bundleContent();
const vite = await createServer({
  configFile: false,
  root: client,
  // Its own, so it doesn't share the game dev server's cache.
  cacheDir: join(client, 'node_modules/.vite-admin'),
  server: {
    // This machine only, unlike the game's dev server.
    host: '127.0.0.1',
    port,
    strictPort: true,
    cors: false,
    open: flags.open ? '/admin.html' : false,
    fs: { allow: [root] },
    watch: { ignored: ['**/.wrangler/**', '**/.admin/**', '**/generated/**'] },
  },
  plugins: [
    // The client's content.ts, which the board's page uses, imports virtual:map-index.
    mapIndex(),
    {
      name: 'board',
      configureServer(s) {
        s.middlewares.use('/board', (req, res) => {
          answer(req, res).catch((err) => {
            console.error(err);
            json(res, 500, { message: err.message });
          });
        });
        s.middlewares.use((req, _res, next) => {
          if (req.url === '/') req.url = '/admin.html';
          next();
        });
      },
    },
  ],
});
await vite.listen();
console.log(`\n  Admin board: http://localhost:${port}/\n`);

async function stop() {
  await Promise.allSettled([vite.close(), ...proxies.map((p) => p.dispose())]);
  rmSync(temp, { recursive: true, force: true });
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
