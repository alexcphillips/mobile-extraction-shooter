#!/usr/bin/env node
// Task board: a local web page over the task queue (scripts/tasks.mjs). Write a task into
// todo/ or backlog/, start and stop a run, watch the task in progress, answer a blocked
// task's questions, and see how each task has moved between states.
//
//   node scripts/tasks-board.mjs [--open] [--port 5191]
//   node scripts/tasks-board.mjs --install | --uninstall   keep it running from login (launchd)
//   node scripts/tasks-board.mjs --cloud-setup             deploy the board's Worker and pair this Mac with it
//   node scripts/tasks-board.mjs --phone-setup [--reset]   a one-time link that adds a passkey (--reset drops the old ones)
//
// The page (packages/tasks/src/board.html) polls /api/state. A run started here is the same
// `tasks.mjs run` as in a terminal, as a child of this server, with its output shown on the
// page; a run started in a terminal shows as running, without its output. A run that
// stops at the usage line (tasks.mjs exits 3) can be started again from the page with --force. Stopping the
// server stops its run, and the task in wip/ is resumed by the next one.
//
// It listens on 127.0.0.1 only, and a request that changes anything must come from the
// page itself (same Origin, JSON body): a task is a prompt an unattended agent will act on,
// so no other site open in the browser may be able to write one or start a run.
//
// Away from the Mac the same page is served by the board's Worker (packages/tasks), which
// signs the owner in by passkey. With tasks/.sync.json present ({ "url", "key" }: the
// Worker's address and the key this Mac syncs with, both written by --cloud-setup), this
// server syncs with it: every SYNC_SECONDS it sends its picture of the queue and takes what was asked for on
// the phone since (a new task, answers, a move, a run), applying each through the same
// actions as a click on this page. Only this side ever calls out: nothing can reach the Mac.
// A sleeping Mac syncs when it wakes, and the requests wait until then.
//
// The "Keep Mac awake" switch holds one `caffeinate -i` while it is on: a sleeping process that
// holds a power assertion, so it costs no CPU, and the display may still turn off. It is told to
// end with this server, and the choice is kept in tasks/.awake so a restarted server takes it up again.
//
// A task moved by hand in the file system is noticed on the next poll and logged as moved
// by you, so the trails stay whole.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import {
  LOCK,
  MODELS,
  STATES,
  TASKS,
  WORKTREES,
  branchExists,
  formatTask,
  git,
  list,
  logEvent,
  move,
  queue,
  save,
  slugOf,
} from './tasks.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const PORT = Number(argv[argv.indexOf('--port') + 1]) || 5191;
const PAGE = resolve(ROOT, 'packages/tasks/src/board.html');
const SYNC_FILE = resolve(TASKS, '.sync.json');
const SYNC_SECONDS = 20;
const AGENT = 'com.mes.tasks-board';
const PLIST = resolve(homedir(), 'Library/LaunchAgents', `${AGENT}.plist`);
const EVENTS = resolve(TASKS, '.events.jsonl');
const AWAKE = resolve(TASKS, '.awake'); // there while the switch is on
const MOVE_TO = ['backlog', 'todo', 'done'];

for (const s of STATES) mkdirSync(resolve(TASKS, s), { recursive: true });

// ---- the board's Worker: deploying it, pairing with it, adding a passkey ----

function readSync() {
  try {
    const c = JSON.parse(readFileSync(SYNC_FILE, 'utf8'));
    return c.url && c.key ? c : null;
  } catch {
    return null;
  }
}

if (argv.includes('--cloud-setup')) {
  const dir = resolve(ROOT, 'packages/tasks');
  const wrangler = resolve(ROOT, 'node_modules/.bin/wrangler');
  const out = execFileSync(wrangler, ['deploy'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  const url = /https:\/\/[^\s]+\.workers\.dev/.exec(out)?.[0];
  if (!url) {
    console.error(`deployed, but no workers.dev address was printed:\n${out}`);
    process.exit(1);
  }
  // The key never leaves this Mac and the Worker's secret store: it is not printed.
  const key = readSync()?.key ?? randomBytes(32).toString('base64url');
  execFileSync(wrangler, ['secret', 'put', 'SYNC_KEY'], { cwd: dir, input: key, stdio: ['pipe', 'ignore', 'inherit'] });
  writeFileSync(SYNC_FILE, `${JSON.stringify({ url, key }, null, 2)}\n`, { mode: 0o600 });
  console.log(`task board: deployed at ${url} and paired with this Mac. Next: --phone-setup`);
  process.exit(0);
}

if (argv.includes('--phone-setup')) {
  const config = readSync();
  if (!config) {
    console.error('not paired with a Worker yet: run --cloud-setup first');
    process.exit(1);
  }
  const code = randomBytes(24).toString('base64url');
  const res = await fetch(new URL('/sync/setup', config.url), {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${config.key}` },
    body: JSON.stringify({ hash: createHash('sha256').update(code).digest('base64url'), reset: argv.includes('--reset') }),
  });
  if (!res.ok) {
    console.error(`the Worker refused (${res.status}): run --cloud-setup again`);
    process.exit(1);
  }
  const link = `${config.url}/#setup=${code}`;
  spawnSync('pbcopy', { input: link });
  // A QR code for the phone's camera, which opens the link in Safari itself: a link opened
  // from inside a mail or chat app lands in that app's own browser, where passkeys may not
  // work. Drawn by macOS (CoreImage, through swift); without swift there is only the link.
  const png = resolve(TASKS, '.logs/phone-setup.png');
  const swift = resolve(TASKS, '.logs/qr.swift');
  mkdirSync(dirname(png), { recursive: true });
  writeFileSync(
    swift,
    `import AppKit
import CoreImage
let a = CommandLine.arguments
let f = CIFilter(name: "CIQRCodeGenerator")!
f.setValue(a[1].data(using: .utf8)!, forKey: "inputMessage")
f.setValue("M", forKey: "inputCorrectionLevel")
let img = f.outputImage!.transformed(by: CGAffineTransform(scaleX: 14, y: 14))
try! NSBitmapImageRep(ciImage: img).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[2]))
`,
  );
  const qr = spawnSync('swift', [swift, link, png], { stdio: 'ignore' }).status === 0;
  if (qr) spawnSync('open', [png]);
  console.log(
    `${qr ? 'Point the phone\'s camera at the QR code that just opened' : 'Open this link in Safari on the phone'}, within 15 minutes, and tap "Set up this device".\n\n  ${link}\n\nThe link is also on the clipboard. It works once; open it in Safari, not inside a mail app. A passkey kept in iCloud Keychain also works on your other Apple devices.`,
  );
  // The code in the picture is spent or run out by then.
  if (qr) spawn('sh', ['-c', `sleep 900; rm -f "${png}"`], { detached: true, stdio: 'ignore' }).unref();
  process.exit(0);
}

// ---- kept running by launchd ----

if (argv.includes('--install') || argv.includes('--uninstall')) {
  const domain = `gui/${process.getuid()}`;
  spawnSync('launchctl', ['bootout', `${domain}/${AGENT}`], { stdio: 'ignore' });
  if (argv.includes('--uninstall')) {
    rmSync(PLIST, { force: true });
    console.log('task board: no longer started at login');
    process.exit(0);
  }
  // launchd starts it with almost no environment: the node running this, git and the
  // claude CLI are put on its PATH by name.
  const path = [dirname(process.execPath), resolve(homedir(), '.local/bin'), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin'].join(':');
  const out = resolve(TASKS, '.logs/board.log');
  mkdirSync(dirname(out), { recursive: true });
  const str = (v) => `<string>${String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</string>`;
  writeFileSync(
    PLIST,
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key>${str(AGENT)}
  <key>ProgramArguments</key><array>${str(process.execPath)}${str(resolve(ROOT, 'scripts/tasks-board.mjs'))}${str('--port')}${str(PORT)}</array>
  <key>WorkingDirectory</key>${str(ROOT)}
  <key>EnvironmentVariables</key><dict><key>PATH</key>${str(path)}</dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>StandardOutPath</key>${str(out)}
  <key>StandardErrorPath</key>${str(out)}
</dict></plist>
`,
  );
  execFileSync('launchctl', ['bootstrap', domain, PLIST]);
  console.log(`task board: started, and kept running from login (http://localhost:${PORT}; log in ${out})`);
  process.exit(0);
}

// ---- the run ----

let child = null;
let log = [];
let startedAt = null;
let held = false; // the last run stopped at the usage line

function runnerPid() {
  if (!existsSync(LOCK)) return null;
  const pid = Number(readFileSync(LOCK, 'utf8'));
  try {
    process.kill(pid, 0);
    return pid;
  } catch {
    return null;
  }
}

function startRun(once, force) {
  if (child || runnerPid()) return 'a run is already going';
  log = [];
  held = false;
  startedAt = Date.now();
  child = spawn(process.execPath, [resolve(ROOT, 'scripts/tasks.mjs'), 'run', ...(once ? ['--once'] : []), ...(force ? ['--force'] : [])], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const take = (d) => {
    for (const line of String(d).split('\n')) if (line.trim()) log.push(line);
    log = log.slice(-300);
  };
  child.stdout.on('data', take);
  child.stderr.on('data', take);
  child.on('close', (code) => {
    held = code === 3;
    log.push(code && !held ? `run ended (exit ${code})` : 'run ended');
    child = null;
  });
  return null;
}

// ---- keeping the Mac awake ----

let awake = null; // the caffeinate process while the switch is on

/** Idle sleep only (-i): the screen still turns off, and a closed lid still sleeps the Mac. */
function holdAwake() {
  const c = spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' });
  awake = c;
  // Ended by something else: the switch must not go on saying the Mac is held awake.
  const gone = () => {
    if (awake === c) awake = null;
  };
  c.on('error', (e) => {
    console.log(`keep awake: ${e.message}`);
    gone();
  });
  c.on('exit', gone);
}

function setAwake(on) {
  if (!on) {
    rmSync(AWAKE, { force: true });
    awake?.kill();
    awake = null;
    return;
  }
  writeFileSync(AWAKE, '');
  if (!awake) holdAwake();
}

for (const sig of ['SIGINT', 'SIGTERM'])
  process.on(sig, () => {
    child?.kill('SIGINT');
    awake?.kill();
    process.exit(0);
  });

// ---- the state the page draws ----

function readEvents() {
  if (!existsSync(EVENTS)) return [];
  const out = [];
  for (const line of readFileSync(EVENTS, 'utf8').split('\n')) {
    try {
      if (line) out.push(JSON.parse(line));
    } catch {
      // a torn line: skipped
    }
  }
  return out;
}

/** The usage windows as the runner last read them (it reads them on every agent call). */
function readUsage() {
  try {
    return JSON.parse(readFileSync(resolve(TASKS, '.usage.json'), 'utf8'));
  } catch {
    return null;
  }
}

/** The last Blocked section's questions, with any answers already written. */
function questionsOf(body) {
  const section = body.slice(body.lastIndexOf('## Blocked'));
  return [...section.matchAll(/^- (.*)\n {2}- Answer: ?(.*)$/gm)].map((m) => ({ q: m[1], a: m[2] }));
}

function withAnswers(body, answers) {
  const at = body.lastIndexOf('## Blocked');
  let i = 0;
  const section = body.slice(at).replace(/^( {2}- Answer:).*$/gm, (line, head) => {
    const a = (answers[i++] ?? '').replace(/\s*\n\s*/g, ' ').trim();
    return a ? `${head} ${a}` : line;
  });
  return body.slice(0, at) + section;
}

/** What a task in wip has to show so far: its branch's commits and its uncommitted files. */
function progressOf(task) {
  const dir = resolve(WORKTREES, task.slug);
  const branch = task.meta.branch;
  if (!branch || !existsSync(dir)) return null;
  const commits = Number(git(['rev-list', '--count', `HEAD..${branch}`]).out) || 0;
  return {
    commits,
    last: commits ? git(['log', '-1', '--format=%s', branch]).out : '',
    uncommitted: git(['status', '--porcelain'], dir).out.split('\n').filter(Boolean).length,
  };
}

function view() {
  const events = readEvents();
  const last = new Map(events.map((e) => [e.slug, e.to]));
  const tasks = STATES.flatMap((s) => list(s));
  for (const t of tasks) {
    if (last.get(t.slug) === t.state) continue;
    const e = { slug: t.slug, from: last.get(t.slug) ?? null, to: t.state, by: 'you' };
    logEvent(e);
    events.push({ at: new Date().toISOString(), ...e });
  }
  const trails = new Map();
  for (const e of events) trails.set(e.slug, [...(trails.get(e.slug) ?? []), e]);
  const waits = new Map(queue().map((t) => [t.slug, t.waits]));
  const states = {};
  for (const s of STATES) {
    states[s] = tasks
      .filter((t) => t.state === s)
      .map((t) => {
        const o = {
          file: t.file,
          slug: t.slug,
          state: s,
          body: t.body,
          order: t.meta.order ?? null,
          branch: t.meta.branch ?? null,
          split: !!t.meta.split,
          parent: t.meta.parent ?? null,
          model: MODELS.includes(t.meta.model) ? t.meta.model : null,
          changed: statSync(t.path).mtimeMs,
          trail: (trails.get(t.slug) ?? []).slice(-10),
        };
        if (s === 'todo') o.waits = waits.get(t.slug) ?? [];
        if (s === 'blocked') o.questions = questionsOf(t.body);
        if (s === 'wip') o.progress = progressOf(t);
        if (s === 'done' && t.meta.branch)
          o.review = !branchExists(t.meta.branch)
            ? 'gone'
            : git(['merge-base', '--is-ancestor', t.meta.branch, 'HEAD']).ok
              ? 'merged'
              : 'to review';
        return o;
      });
  }
  states.todo.sort((a, b) => (Number(a.order) || 1e9) - (Number(b.order) || 1e9));
  states.done.sort((a, b) => b.changed - a.changed);
  const pid = runnerPid();
  return {
    states,
    events: events.slice(-40).reverse(),
    runner: { running: !!pid || !!child, here: !!child, startedAt: child ? startedAt : null, log, held },
    usage: readUsage(),
    awake: { on: !!awake },
    sync: syncNote,
  };
}

// ---- changes ----

const find = (state, file) => list(state).find((t) => t.file === file);

const actions = {
  create({ text, title, state, model }) {
    if (!text?.trim()) return 'the task is empty';
    if (!['todo', 'backlog'].includes(state)) return 'a new task goes to todo or backlog';
    const taken = new Set(STATES.flatMap((s) => list(s).map((t) => t.slug)));
    const base = slugOf(title?.trim() || text.trim().split(/\s+/).slice(0, 7).join(' ')).slice(0, 60) || 'task';
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    const body = `${title?.trim() ? `# ${title.trim()}\n\n` : ''}${text.trim()}\n`;
    writeFileSync(resolve(TASKS, state, `${slug}.md`), formatTask({ model: MODELS.includes(model) && model !== MODELS[0] ? model : undefined }, body));
    logEvent({ slug, from: null, to: state, by: 'you' });
  },
  move({ file, from, to }) {
    const t = find(from, file);
    if (!t) return 'that task has moved: the board will catch up';
    if (from === 'wip') return 'a task being worked moves when its run ends';
    if (!MOVE_TO.includes(to)) return `a task cannot be moved to ${to} by hand`;
    move(t, to, 'you');
  },
  save({ file, state, body }) {
    const t = find(state, file);
    if (!t) return 'that task has moved: the board will catch up';
    if (state === 'wip') return 'a task being worked cannot be edited';
    t.body = body.endsWith('\n') ? body : `${body}\n`;
    save(t);
  },
  model({ file, state, model }) {
    const t = find(state, file);
    if (!t) return 'that task has moved: the board will catch up';
    if (state === 'wip') return 'a task being worked keeps its model';
    if (!MODELS.includes(model)) return 'no such model';
    t.meta.model = model === MODELS[0] ? undefined : model;
    save(t);
  },
  answer({ file, answers }) {
    const t = find('blocked', file);
    if (!t) return 'that task has moved: the board will catch up';
    t.body = withAnswers(t.body, answers ?? []);
    writeFileSync(t.path, formatTask(t.meta, t.body));
    move(t, 'todo', 'you');
  },
  run: ({ once, force }) => startRun(!!once, !!force),
  stop() {
    if (!child) return 'no run was started from this page';
    child.kill('SIGINT');
  },
  awake: ({ on }) => setAwake(on === true),
};

// ---- sync with the board's Worker ----

const DONE_SENT = 40;
let syncNote = 'off';

let applied = []; // requests applied since the Worker last heard
let sentHash = '';

/** One exchange. Resolves true when requests came back, so the next exchange follows at once. */
async function syncOnce(config) {
  const picture = view();
  picture.states.done = picture.states.done.slice(0, DONE_SENT);
  picture.runner.log = picture.runner.log.slice(-120);
  picture.runner.here = picture.runner.running && picture.runner.here;
  const hash = createHash('sha1').update(JSON.stringify(picture)).digest('hex');
  const res = await fetch(new URL('/sync', config.url), {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${config.key}` },
    body: JSON.stringify({ applied, snapshot: hash === sentHash ? null : picture }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(res.status === 403 ? 'refused: the sync key does not match the Worker (run --cloud-setup again)' : `the Worker answered ${res.status}`);
  const { ops } = await res.json();
  sentHash = hash;
  applied = [];
  for (const op of ops) {
    let error = null;
    try {
      error = (Object.hasOwn(actions, op.type) ? actions[op.type](op.args ?? {}) : 'unknown request') ?? null;
    } catch (e) {
      error = String(e.message ?? e);
    }
    applied.push({ id: op.id, error });
    console.log(`sync: ${op.type}${error ? ` refused: ${error}` : ''}`);
  }
  return ops.length > 0;
}

async function syncLoop() {
  for (;;) {
    const config = readSync();
    let more = false;
    if (!config) syncNote = 'off';
    else {
      try {
        more = await syncOnce(config);
        if (syncNote !== 'on') console.log(`sync: connected to ${new URL(config.url).host}`);
        syncNote = 'on';
      } catch (e) {
        const note = String(e.message ?? e);
        if (syncNote !== note) console.log(`sync: ${note}`);
        syncNote = note;
      }
    }
    if (!more) await new Promise((r) => setTimeout(r, SYNC_SECONDS * 1000));
  }
}

// ---- the server ----

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

const server = createServer((req, res) => {
  const hosts = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
  if (!hosts.includes(req.headers.host)) return send(res, 403, { error: 'wrong host' });
  const path = new URL(req.url, 'http://x').pathname;
  if (req.method === 'GET' && path === '/') return send(res, 200, readFileSync(PAGE, 'utf8'), 'text/html');
  if (req.method === 'GET' && path === '/api/state') return send(res, 200, view());
  const action = req.method === 'POST' && actions[path.replace('/api/', '')];
  if (!action) return send(res, 404, { error: 'not found' });
  if (
    req.headers.origin !== `http://${req.headers.host}` ||
    !String(req.headers['content-type']).startsWith('application/json')
  )
    return send(res, 403, { error: 'only the board itself may change tasks' });
  let raw = '';
  req.on('data', (d) => {
    raw += d;
    if (raw.length > 1e6) req.destroy();
  });
  req.on('end', () => {
    try {
      const error = action(JSON.parse(raw || '{}'));
      send(res, error ? 400 : 200, error ? { error } : view());
    } catch (e) {
      send(res, 500, { error: String(e.message ?? e) });
    }
  });
});

server.listen(PORT, '127.0.0.1', () => {
  const url = `http://localhost:${PORT}`;
  console.log(`task board: ${url}`);
  if (existsSync(AWAKE)) holdAwake();
  if (argv.includes('--open')) spawn('open', [url], { stdio: 'ignore' });
  syncLoop();
});
