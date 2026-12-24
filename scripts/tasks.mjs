#!/usr/bin/env node
// Task queue: works the task files in tasks/todo/ one at a time, each with a headless Claude
// agent in its own git worktree and branch, and files each task by its state. A task is one
// markdown file holding a prompt (a bug, a prod issue, a feature). Its folder is its state:
//
//   tasks/backlog/  parked: never read
//   tasks/todo/     queued for the next run
//   tasks/wip/      being worked now
//   tasks/blocked/  waiting on the user: the questions are at the end of the file
//   tasks/done/     finished: the summary and the branch to review are at the end of the file
//
//   node scripts/tasks.mjs             what is in each state, and what each todo waits on
//   node scripts/tasks.mjs run         triage the new todos, then work the queue until empty
//   node scripts/tasks.mjs run --once  work one task and stop
//   node scripts/tasks.mjs triage      triage only
//   … run --force / triage --force     start even at or past the usage line (see below)
//
// Triage is one read-only agent call over every todo: it judges whether each is workable
// (if not, the task goes to blocked/ with its questions before any work is spent), which
// tasks must come after which, and the order. The runner writes that to the task's
// frontmatter (`order`, `after`), which the user may edit.
//
// Large work is split two ways. Triage breaks a task too big for one session into pieces,
// each a task file of its own that follows the one before, and files the parent under done/
// as split. A worker that finds its task bigger than it looked finishes a piece that stands
// alone and returns the rest as follow-up tasks, which are queued after it.
//
// A worker runs in a worktree of HEAD under ../<repo>-tasks/<task>, on branch task/<task>,
// so it never touches the main tree or its uncommitted work, and it cannot see that work
// either. It commits to its branch and never merges, pushes or deploys: done means "ready
// for review". A task that comes after an unmerged task starts with that task's branch
// merged in. A blocked task keeps its worktree and session: answer in the file, move it
// back to todo/, and the next run resumes the same session. A done task moved back to todo/
// with a note is resumed the same way.
//
// The runner owns every file move; the agent only returns a verdict. One runner at a time
// (tasks/.runner.lock); a task left in wip/ by a stopped run is resumed first. Each agent
// call's raw result is kept in tasks/.logs/, and every move is logged in tasks/.events.jsonl.
// scripts/tasks-board.mjs is a local web page over all of this, and syncs it with the
// board's Worker (packages/tasks) so the queue can be used from a phone.
//
// A run is never billed and keeps clear of the usage limit. Agents sign in with the Claude
// subscription only (API keys are taken out of their environment). Before the first call,
// and before each task after it, the runner reads the account's usage windows: it will not
// start at or past TASKS_USAGE_LIMIT of any window (default 0.9) unless --force is given, and
// exits 3. A task already being worked is let finish. Whatever is forced, it refuses to run
// while extra usage is turned on for the account, or if the limits cannot be read, and stops
// an agent that reports an API key in use or a move onto paid extra usage.
//
// Env: TASKS_MODEL (for tasks that name no model of their own; default claude-opus-5-6), TASKS_TIMEOUT_MIN (per task, default 120),
// TASKS_BUDGET_USD (a spending cap per agent call: unset means none),
// TASKS_WORKTREES (the worktree folder), CLAUDE_BIN (the claude CLI).
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
export const TASKS = process.env.TASKS_DIR ?? resolve(ROOT, 'tasks');
export const WORKTREES = process.env.TASKS_WORKTREES ?? `${ROOT}-tasks`;
const MODEL = process.env.TASKS_MODEL ?? 'claude-opus-5-6';
/** The models a task may name in its `model` line; a task that names none takes MODEL. */
export const MODELS = ['claude-opus-5-6', 'claude-fable-5-2'];
const modelOf = (task) => (MODELS.includes(task.meta.model) ? task.meta.model : MODEL);
const TIMEOUT_MIN = Number(process.env.TASKS_TIMEOUT_MIN) || 120;
const BUDGET = Number(process.env.TASKS_BUDGET_USD) || 0;
const USAGE_LIMIT = Number(process.env.TASKS_USAGE_LIMIT) || 0.9;
export const STATES = ['backlog', 'todo', 'wip', 'blocked', 'done'];
export const LOCK = resolve(TASKS, '.runner.lock');
const LOGS = resolve(TASKS, '.logs');

// Deploys and pushes are refused by rule as well as by the prompt; the worktree's wrangler
// is a stub that refuses anything reaching prod (see linkModules).
const DENY = [
  'Bash(git push:*)',
  'Bash(npm run deploy:*)',
  'Bash(npm run deploy)',
  'Bash(node scripts/admin.mjs:*)',
].join(',');

const today = () => new Date().toISOString().slice(0, 10);
/** Free text (a title) as a task name. Never empty: a name of symbols alone is "task". */
export const slugify = (text, max = Infinity) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, max)
    .replace(/-$/, '') || 'task';
/** A task file's name, which its branch and worktree take. */
export const slugOf = (file) => slugify(basename(file, extname(file)));

/** A name no task has yet, in any state: the wanted one, or it with a number. */
export function freeSlug(name, max, taken = new Set(STATES.flatMap((s) => list(s).map((t) => t.slug)))) {
  const base = slugify(name, max);
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

// ---- task files ----

/** A task file's runner-kept frontmatter and its body. */
export function parseTask(text) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: text.slice(m[0].length) };
}

export function formatTask(meta, body) {
  const keys = Object.keys(meta).filter((k) => meta[k] !== undefined && meta[k] !== '');
  if (!keys.length) return body;
  return `---\n${keys.map((k) => `${k}: ${meta[k]}`).join('\n')}\n---\n${body}`;
}

const afterOf = (meta) =>
  (meta.after ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export function list(state) {
  const dir = resolve(TASKS, state);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => !f.startsWith('.') && /\.(md|txt)$/.test(f))
    .sort()
    .map((f) => {
      const path = resolve(dir, f);
      return { state, file: f, path, slug: slugOf(f), ...parseTask(readFileSync(path, 'utf8')) };
    });
}

export function save(task) {
  writeFileSync(task.path, formatTask(task.meta, task.body));
}

/** One line per move in tasks/.events.jsonl: the task board draws each task's trail from it. */
export function logEvent(event) {
  appendFileSync(resolve(TASKS, '.events.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), ...event })}\n`);
}

/** Never onto another file: the board is told no, and the runner, which cannot stop to ask, sets that file aside. */
export function move(task, state, by = 'runner') {
  const to = resolve(TASKS, state, task.file);
  if (to !== task.path && existsSync(to)) {
    if (by === 'you') throw new Error(`${state}/ already holds a ${task.file}: rename one of them`);
    renameSync(to, resolve(TASKS, state, `${freeSlug(task.slug)}${extname(task.file)}`));
  }
  renameSync(task.path, to);
  logEvent({ slug: task.slug, from: task.state, to: state, by });
  task.path = to;
  task.state = state;
}

/**
 * Files put in backlog/ or todo/ by hand may share a name with another task ("Fix it.md" and
 * "fix-it.md", or one finished earlier), and with it a branch and a worktree. Such a file is
 * renamed to a free name. A task that has been worked keeps its name.
 */
export function separateNames() {
  const tasks = STATES.flatMap((s) => list(s));
  const fresh = (t) => ['backlog', 'todo'].includes(t.state) && !t.meta.branch && !t.meta.session;
  const taken = new Set(tasks.filter((t) => !fresh(t)).map((t) => t.slug));
  // A task already triaged keeps its name over a newcomer: others may be set to follow it.
  const newcomers = tasks.filter(fresh).sort((a, b) => !!b.meta.order - !!a.meta.order);
  const all = new Set(tasks.map((t) => t.slug));
  for (const t of newcomers) {
    if (taken.has(t.slug)) {
      const slug = freeSlug(t.slug, Infinity, all);
      renameSync(t.path, resolve(TASKS, t.state, `${slug}${extname(t.file)}`));
      console.log(`renamed: ${t.state}/${t.file} to ${slug}${extname(t.file)} (another task has its name)`);
      t.slug = slug;
      all.add(slug);
    }
    taken.add(t.slug);
  }
}

/** Todos in working order, and for each whether everything it comes after is done. */
export function queue() {
  const done = new Set(list('done').map((t) => t.slug));
  const known = new Set(STATES.flatMap((s) => list(s).map((t) => t.slug)));
  return list('todo')
    .filter((t) => t.meta.order)
    .sort((a, b) => Number(a.meta.order) - Number(b.meta.order) || a.slug.localeCompare(b.slug))
    .map((t) => ({
      ...t,
      waits: afterOf(t.meta).filter((s) => known.has(s) && !done.has(s)),
    }));
}

// ---- git and the worktree ----

export function git(args, cwd = ROOT) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() };
}

export const branchExists = (b) => git(['rev-parse', '--verify', '--quiet', `refs/heads/${b}`]).ok;

/**
 * The worktree's node_modules: links to the main tree's installed packages (a second
 * install would not fit), with the workspace's own packages pointing at the worktree's
 * copies and wrangler replaced by a stub that refuses anything reaching prod.
 */
export function linkModules(dir) {
  const src = resolve(ROOT, 'node_modules');
  const dst = resolve(dir, 'node_modules');
  if (existsSync(dst) || !existsSync(src)) return;
  mkdirSync(dst);
  for (const e of readdirSync(src)) {
    if (e === '@mes') {
      mkdirSync(resolve(dst, e));
      for (const p of readdirSync(resolve(src, e)))
        symlinkSync(`../../packages/${p}`, resolve(dst, e, p));
    } else if (e === '.bin') {
      mkdirSync(resolve(dst, e));
      for (const b of readdirSync(resolve(src, e))) {
        const real = resolve(src, e, b);
        if (/^wrangler2?$/.test(b)) {
          writeFileSync(
            resolve(dst, e, b),
            `#!/bin/sh\nfor a in "$@"; do case "$a" in\n  deploy|publish|rollback|secret|versions|deployments|delete|tail|--remote)\n    echo "wrangler $a is refused in a task run: deploys and prod access are the user's" >&2; exit 1;;\nesac; done\nexec "${real}" "$@"\n`,
          );
          chmodSync(resolve(dst, e, b), 0o755);
        } else symlinkSync(real, resolve(dst, e, b));
      }
    } else if (!e.startsWith('.')) symlinkSync(resolve(src, e), resolve(dst, e));
  }
}

/** The task's worktree on its branch, made if missing, with the tasks it follows merged in. */
export function ensureWorktree(slug, branch, after = []) {
  const dir = resolve(WORKTREES, slug);
  if (!existsSync(dir)) {
    mkdirSync(WORKTREES, { recursive: true });
    git(['worktree', 'prune']);
    const r = branchExists(branch)
      ? git(['worktree', 'add', dir, branch])
      : git(['worktree', 'add', '-b', branch, dir, 'HEAD']);
    if (!r.ok) return { error: `could not make the worktree: ${r.err}` };
  }
  linkModules(dir);
  for (const dep of after) {
    const b = `task/${dep}`;
    if (!branchExists(b) || git(['merge-base', '--is-ancestor', b, 'HEAD'], dir).ok) continue;
    const m = git(['merge', '--no-edit', b], dir);
    if (!m.ok) {
      git(['merge', '--abort'], dir);
      return { error: `branch ${b} (a task this one follows) does not merge cleanly into ${branch}` };
    }
  }
  return { dir };
}

// ---- the agent ----

function claudeBin() {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  const onPath = spawnSync('which', ['claude'], { encoding: 'utf8' });
  if (onPath.status === 0) return onPath.stdout.trim();
  const local = resolve(homedir(), '.local/bin/claude');
  if (existsSync(local)) return local;
  throw new Error('claude CLI not found: set CLAUDE_BIN');
}

let running = null;

// ---- usage: never billed, and not started near the limit ----

let usage = null;

/** Keeps the account's latest usage-limit figures, which every agent call reports as it runs. */
function noteUsage(info) {
  const windows = info.unifiedWindows ?? {
    [info.rateLimitType ?? 'limit']: { utilization: info.utilization, resetsAt: info.resetsAt },
  };
  usage = { at: Date.now(), windows, overage: info.overageStatus ?? null, usingOverage: !!info.isUsingOverage };
  writeFileSync(resolve(TASKS, '.usage.json'), JSON.stringify(usage));
}

/** A reason no run may start whatever the user says: one that could cost money. */
function chargeRisk() {
  if (!usage) return 'the account\'s usage limits could not be read, so a run cannot be shown to be free';
  if (usage.usingOverage) return 'the account is on paid extra usage';
  if (usage.overage && usage.overage !== 'rejected')
    return 'extra usage is turned on for this account, so a run could be billed once a limit is reached: turn it off in the Claude account settings';
  return null;
}

/** A reason not to start now that --force overrules: a usage window at or past the limit. */
function overLimit() {
  const [name, w] =
    Object.entries(usage?.windows ?? {})
      .filter(([, x]) => typeof x.utilization === 'number')
      .sort((a, b) => b[1].utilization - a[1].utilization)[0] ?? [];
  if (!w || w.utilization < USAGE_LIMIT) return null;
  const resets = w.resetsAt ? `, resets ${new Date(w.resetsAt * 1000).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : '';
  return `the ${name.replace(/_/g, ' ')} usage limit is at ${Math.round(w.utilization * 100)}% (the line is ${Math.round(USAGE_LIMIT * 100)}%${resets})`;
}

/** Reads the limits with the smallest call there is, away from the repository so no project context is loaded. */
async function probeUsage() {
  usage = null;
  const r = await claude({ args: ['--model', 'claude-haiku-5-5'], cwd: tmpdir(), prompt: 'Reply with the one word: ok', timeoutMin: 2, log: 'usage-probe' });
  return r.error ?? null;
}

/**
 * One headless agent call. Resolves with its structured verdict, or an error string. It is
 * signed in with the Claude subscription only: API keys and cloud-provider switches are
 * taken out of its environment, and it is stopped if it reports an API key in use or a move
 * onto paid extra usage.
 */
function claude({ args, cwd, prompt, schema, timeoutMin, log }) {
  const env = { ...process.env };
  // The agent's `node` is the one running this script, whatever the shell's default is.
  env.PATH = `${dirname(process.execPath)}:${env.PATH}`;
  for (const k of [
    'CLAUDECODE',
    'CLAUDE_CODE_ENTRYPOINT',
    'CLAUDE_CODE_SSE_PORT',
    'ANTHROPIC_API_KEY',
    'ANTHROPIC_AUTH_TOKEN',
    'CLAUDE_CODE_USE_BEDROCK',
    'CLAUDE_CODE_USE_VERTEX',
    'CLAUDE_CODE_USE_FOUNDRY',
  ])
    delete env[k];
  return new Promise((done) => {
    const child = spawn(
      claudeBin(),
      [
        '-p',
        '--output-format',
        'stream-json',
        '--verbose',
        ...(schema ? ['--json-schema', JSON.stringify(schema)] : []),
        ...(BUDGET ? ['--max-budget-usd', String(BUDGET)] : []),
        ...args,
      ],
      { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] },
    );
    running = child;
    let out = '';
    let pending = '';
    let err = '';
    let result = null;
    let billed = null;
    let timedOut = false;
    const read = (line) => {
      let m;
      try {
        m = JSON.parse(line);
      } catch {
        return;
      }
      if (m.type === 'result') result = m;
      else if (m.type === 'system' && m.subtype === 'init' && m.apiKeySource && m.apiKeySource !== 'none')
        billed = `it is signed in with an API key (${m.apiKeySource}), not the subscription`;
      else if (m.type === 'rate_limit_event' && m.rate_limit_info) {
        noteUsage(m.rate_limit_info);
        if (m.rate_limit_info.isUsingOverage) billed = 'it moved onto paid extra usage';
      }
      if (billed) child.kill('SIGTERM');
    };
    child.stdout.on('data', (d) => {
      out += d;
      pending += d;
      for (let i; (i = pending.indexOf('\n')) >= 0; pending = pending.slice(i + 1)) read(pending.slice(0, i));
    });
    child.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
    }, timeoutMin * 60_000);
    child.on('error', (e) => (err += String(e)));
    child.on('close', (code) => {
      clearTimeout(timer);
      running = null;
      if (pending) read(pending);
      mkdirSync(LOGS, { recursive: true });
      writeFileSync(resolve(LOGS, `${log}-${Date.now()}.jsonl`), out || err);
      const verdict = result?.structured_output;
      const cost = result?.total_cost_usd;
      if (billed) return done({ error: `the agent was stopped so that nothing is billed: ${billed}`, cost });
      if (timedOut) return done({ error: `the agent ran past ${timeoutMin} minutes and was stopped`, cost });
      if (schema && !verdict)
        return done({
          error: `the agent returned no verdict (exit ${code}): ${String(result?.result ?? err).slice(0, 400)}`,
          cost,
        });
      if (!schema && !result) return done({ error: `the call failed (exit ${code}): ${err.slice(0, 300)}` });
      done({ verdict, cost });
    });
    child.stdin.end(prompt);
  });
}

/** The user's standing preferences: a worktree is another folder, so the agent has no memory of them. */
function memoryNote() {
  const dir = resolve(homedir(), '.claude/projects', ROOT.replace(/[/.]/g, '-'), 'memory');
  const index = resolve(dir, 'MEMORY.md');
  if (!existsSync(index)) return '';
  return `\n\nThe user's standing preferences, one line each (each names a file in ${dir}: read the ones that bear on this task before working):\n${readFileSync(index, 'utf8')}`;
}

const PIECES = {
  type: 'array',
  items: {
    type: 'object',
    required: ['name', 'text'],
    properties: { name: { type: 'string' }, text: { type: 'string' } },
  },
};

const TRIAGE_SCHEMA = {
  type: 'object',
  required: ['tasks'],
  properties: {
    tasks: {
      type: 'array',
      items: {
        type: 'object',
        required: ['task', 'workable', 'order', 'after', 'questions', 'split'],
        properties: {
          task: { type: 'string' },
          workable: { type: 'boolean' },
          order: { type: 'integer' },
          after: { type: 'array', items: { type: 'string' } },
          questions: { type: 'array', items: { type: 'string' } },
          split: PIECES,
        },
      },
    },
  },
};

const WORK_SCHEMA = {
  type: 'object',
  required: ['status', 'summary', 'questions'],
  properties: {
    status: { enum: ['done', 'blocked'] },
    summary: { type: 'string' },
    questions: { type: 'array', items: { type: 'string' } },
    followups: PIECES,
  },
};

function triagePrompt(todos, others) {
  return `You are triaging a queue of task files for this repository. Each task will later be worked, one at a time, by an unattended agent in its own git worktree of the committed code, on its own branch. Do not do any of the work now, and change nothing: read the tasks, and look at the code and docs only as far as judging them needs.

For every task in "Queue", decide:
- workable: can an agent start it as written and expect to finish without the user? false when the task is too vague to act on, has readings that lead to different code, conflicts with a rule in CLAUDE.md, or needs a decision, access or review that is the user's (deploying, prod data, a map plan the user must approve first). A task that already holds the user's answers to earlier questions is judged with those answers.
- questions: when not workable, the specific questions or the reason, each one answerable in a line. Empty when workable.
- after: the names of other tasks (from Queue or "Other tasks") whose changes this one needs first, or that touch the same code so closely that working them apart would conflict. Empty when independent. Keep it to real dependencies.
- split: empty unless a workable task is too large for one session: several features in one file, or work across unrelated systems that would make one branch too big to review. Then break it into the fewest pieces that each stand alone as a task and as a branch, in working order, each with a short name and a text complete in itself (its worker never sees the parent or the other pieces, so carry over every constraint and detail that applies). A task with several steps toward one change is not split.
- order: its place in the queue, 1 first, every task a different number. Dependencies first, then prod issues and bugs before features, then small before large.

Return every Queue task exactly once, named as given.

## Queue
${todos.map((t) => `### ${t.slug}${t.meta.after ? ` (set to come after: ${t.meta.after})` : ''}${t.meta.parent ? ` (a piece of ${t.meta.parent}: not to be split again)` : ''}\n${t.body.trim()}`).join('\n\n')}

## Other tasks (not yours to judge)
${others.length ? others.map((t) => `- ${t.slug} (${t.state})`).join('\n') : '(none)'}
`;
}

function workPrompt(task, dir, branch) {
  return `You are working one task from the user's task queue, unattended: nobody can answer a question or approve a prompt while you work.

Where you are: ${dir}, a git worktree of the repository on branch ${branch}. The user's main tree is ${ROOT}; it holds uncommitted work from other sessions that this worktree does not have. Do not read state from it or write to it. If the task seems to be about code that is not in this worktree, that is the likely reason: say so and return blocked.

Rules for this run, on top of CLAUDE.md:
- Commit your work to ${branch} as you go, with clear messages. Never merge, rebase onto or commit to main, never push, never deploy, and never touch prod (no admin board, no remote wrangler commands). If the task needs one of those, do everything up to it and list it in your summary as a step for the user.
- Run \`node scripts/check.mjs\` before finishing and fix what your change fails.
- Where CLAUDE.md or the docs say to ask the user or to show them something for review first (a map plan, before-and-after shots, a design with readings that lead to different code), do not guess: commit what is safely done and return blocked.
- Small, easily reversed choices are yours: make them and name them in the summary.

When you finish, return:
- status "done" with a summary: what you changed and why, what you verified and how, any choices you made, and any step left for the user. For a task that asks a question, the summary is the answer.
- followups, only when the task turned out larger than one session should carry: finish a piece that stands on its own and passes its checks, and return each remaining piece as a follow-up with a short name and a text complete in itself (its worker starts cold and sees only that text). They are queued as new tasks after this one. Do not use them for optional ideas.
- status "blocked" with questions: each one specific, answerable in a line or two, with your recommended answer. Put what you got done so far in the summary.
${memoryNote()}

## Task: ${task.slug}
${task.body.trim()}
`;
}

// ---- triage ----

/** A new task file in todo/ written by the runner: a piece of a split task, or a follow-up. */
function addTask(name, text, meta) {
  const slug = freeSlug(name, 70);
  const task = { state: 'todo', file: `${slug}.md`, path: resolve(TASKS, 'todo', `${slug}.md`), slug, meta, body: `${text.trim()}\n` };
  save(task);
  logEvent({ slug, from: null, to: 'todo', by: 'runner' });
  return task;
}

async function triage() {
  separateNames();
  const todos = list('todo');
  if (!todos.some((t) => !t.meta.order)) return;
  console.log(`triage: reading ${todos.length} todo${todos.length > 1 ? 's' : ''}…`);
  const others = ['wip', 'blocked', 'done'].flatMap((s) => list(s));
  const r = await claude({
    args: ['--model', MODEL, '--permission-mode', 'dontAsk', '--allowedTools', 'Read,Grep,Glob'],
    cwd: ROOT,
    prompt: triagePrompt(todos, others),
    schema: TRIAGE_SCHEMA,
    timeoutMin: 20,
    log: 'triage',
  });
  if (r.error) throw new Error(`triage failed: ${r.error}`);
  const known = new Set([...todos, ...others].map((t) => t.slug));
  const replaced = new Map();
  for (const t of todos) {
    const v = r.verdict.tasks.find((x) => slugOf(x.task) === t.slug);
    if (!v) continue; // left without an order: the next run triages it again
    if (!v.workable) {
      // No order is kept, so the task is triaged again when it comes back with answers.
      delete t.meta.order;
      block(t, v.questions.length ? v.questions : ['Triage judged this not workable as written.'], 'at triage');
      continue;
    }
    t.meta.order = String(v.order);
    t.meta.after = v.after.map(slugOf).filter((s) => known.has(s) && s !== t.slug).join(', ');
    if (v.split?.length > 1) {
      // The pieces take the parent's place: each follows the one before, the first follows
      // what the parent followed, and whatever followed the parent now follows the last.
      const made = v.split.map((p, i) =>
        addTask(`${t.slug}-${i + 1}-${p.name}`, p.text, { order: `${v.order}.${String(i + 1).padStart(2, '0')}`, parent: t.slug, model: t.meta.model }),
      );
      made.forEach((m, i) => {
        m.meta.after = i ? made[i - 1].slug : t.meta.after;
        save(m);
      });
      replaced.set(t.slug, made.at(-1).slug);
      t.meta = { split: made.map((m) => m.slug).join(', ') };
      t.body = `${t.body.trimEnd()}\n\n## Split at triage (${today()})\n${made.map((m) => `- ${m.slug}`).join('\n')}\n`;
      save(t);
      move(t, 'done');
      console.log(`  ${v.order}. ${t.slug}: split into ${made.length}`);
      continue;
    }
    save(t);
    console.log(`  ${v.order}. ${t.slug}${t.meta.after ? `  (after ${t.meta.after})` : ''}`);
  }
  if (replaced.size)
    for (const t of list('todo')) {
      const after = afterOf(t.meta).map((s) => (t.meta.parent === s ? s : (replaced.get(s) ?? s)));
      if (after.join(', ') !== afterOf(t.meta).join(', ')) {
        t.meta.after = after.join(', ');
        save(t);
      }
    }
  if (r.cost) console.log(`  triage effort: about $${r.cost.toFixed(2)} worth of usage at API prices (nothing charged)`);
}

function block(task, questions, when, summary = '') {
  task.body = `${task.body.trimEnd()}\n\n## Blocked ${when} (${today()})\n${summary ? `${summary.trim()}\n\n` : ''}${questions
    .map((q) => `- ${q}\n  - Answer: `)
    .join('\n')}\n\nAnswer above, then move this file back to tasks/todo/.\n`;
  save(task);
  move(task, 'blocked');
  console.log(`  blocked: ${task.slug}`);
}

// ---- work ----

async function work(task) {
  const branch = task.meta.branch ?? `task/${task.slug}`;
  const resume = task.meta.session;
  task.meta.branch = branch;
  task.meta.session ??= randomUUID();
  save(task);
  if (task.state !== 'wip') move(task, 'wip');
  console.log(`work: ${task.slug} on ${branch} with ${modelOf(task)}${resume ? ' (resuming)' : ''}`);

  const wt = ensureWorktree(task.slug, branch, afterOf(task.meta));
  if (wt.error) return block(task, [wt.error], 'by the runner');

  const base = ['--model', modelOf(task), '--permission-mode', 'auto', '--permission-prompts', 'none', '--disallowedTools', DENY];
  const call = (session, prompt) =>
    claude({ args: [...base, ...session], cwd: wt.dir, prompt, schema: WORK_SCHEMA, timeoutMin: TIMEOUT_MIN, log: task.slug });
  let r;
  if (resume) {
    r = await call(
      ['--resume', resume],
      `The user has moved this task back to the queue. Read their answers or notes in the task below, then carry on under the same rules as before.\n\n## Task: ${task.slug}\n${task.body.trim()}\n`,
    );
  }
  if (!resume || (r.error && !r.cost)) {
    // A first run, or a session that could not be resumed: start one afresh.
    if (resume) task.meta.session = randomUUID();
    save(task);
    r = await call(['--session-id', task.meta.session], workPrompt(task, wt.dir, branch));
  }

  // Nothing the agent left uncommitted is lost with the worktree.
  if (git(['status', '--porcelain'], wt.dir).out) {
    git(['add', '-A'], wt.dir);
    git(['commit', '-m', `Task ${task.slug}: work the agent left uncommitted`], wt.dir);
  }
  const commits = Number(git(['rev-list', '--count', `HEAD..${branch}`]).out) || 0;
  const cost = r.cost ? ` Effort: about $${r.cost.toFixed(2)} worth of usage at API prices. Nothing was charged; it came out of your subscription's limits.` : '';
  const where = `Worktree ${wt.dir}; to read the session: cd there and \`claude --resume ${task.meta.session}\`.`;

  if (r.error) return block(task, [r.error], 'by the runner', `${where}${cost}`);
  if (r.verdict.status === 'blocked') {
    const qs = r.verdict.questions.length ? r.verdict.questions : ['The agent stopped without a question: see the summary.'];
    return block(task, qs, 'by the agent', `${r.verdict.summary}\n\n${commits} commit${commits === 1 ? '' : 's'} so far on ${branch}. ${where}${cost}`);
  }

  // Follow-ups are queued after this task and left without an order, so triage places them.
  const more = (r.verdict.followups ?? []).map((p) => addTask(`${task.slug}-then-${p.name}`, p.text, { after: task.slug, parent: task.slug, model: task.meta.model }));

  git(['worktree', 'remove', '--force', wt.dir]);
  let review;
  if (commits) review = `Branch ${branch}, ${commits} commit${commits === 1 ? '' : 's'} ahead of main: \`git diff main...${branch}\` to review, \`git merge ${branch}\` to take it.`;
  else {
    git(['branch', '-D', branch]);
    delete task.meta.branch;
    review = 'No code changes.';
  }
  const queued = more.length ? `\n\nQueued as follow-ups: ${more.map((m) => m.slug).join(', ')}.` : '';
  task.body = `${task.body.trimEnd()}\n\n## Done (${today()})\n${r.verdict.summary.trim()}${queued}\n\n${review}${cost}\n`;
  save(task);
  move(task, 'done');
  console.log(`  done: ${task.slug}${commits ? ` (${branch})` : ''}`);
}

// ---- commands ----

function status() {
  const waits = new Map(queue().map((t) => [t.slug, t.waits]));
  for (const s of STATES) {
    const tasks = list(s);
    console.log(`${s} (${tasks.length})`);
    for (const t of tasks) {
      let note = '';
      if (s === 'todo') {
        if (!t.meta.order) note = 'not triaged yet';
        else note = `order ${t.meta.order}${waits.get(t.slug)?.length ? `, waits on ${waits.get(t.slug).join(', ')}` : ''}`;
      } else if (s === 'done' && t.meta.branch) {
        if (!branchExists(t.meta.branch)) note = `${t.meta.branch} (branch gone)`;
        else note = git(['merge-base', '--is-ancestor', t.meta.branch, 'HEAD']).ok ? `${t.meta.branch} merged` : `${t.meta.branch} to review`;
      } else if (s === 'blocked') {
        note = (/\n- ([^\n]*)/.exec(t.body.slice(t.body.lastIndexOf('## Blocked')))?.[1] ?? '').slice(0, 90);
      }
      console.log(`  ${t.file}${note ? `  — ${note}` : ''}`);
    }
  }
}

function lock() {
  if (existsSync(LOCK)) {
    const pid = Number(readFileSync(LOCK, 'utf8'));
    let alive = false;
    try {
      process.kill(pid, 0);
      alive = true;
    } catch {
      // a dead runner's lock
    }
    if (alive) {
      console.error(`another runner is working the queue (pid ${pid})`);
      process.exit(1);
    }
  }
  writeFileSync(LOCK, String(process.pid));
  const release = () => {
    try {
      unlinkSync(LOCK);
    } catch {
      // already gone
    }
  };
  process.on('exit', release);
  for (const sig of ['SIGINT', 'SIGTERM'])
    process.on(sig, () => {
      running?.kill('SIGTERM');
      console.error('\nstopped: a task left in wip/ is resumed by the next run');
      process.exit(130);
    });
}

function notify(text) {
  try {
    execFileSync('osascript', ['-e', `display notification ${JSON.stringify(text)} with title "Task queue"`]);
  } catch {
    // no notification center: the terminal has the same line
  }
}

/** Whether a call may start now; says why when not. */
function mayStart(force) {
  const stop = chargeRisk() ?? (force ? null : overLimit());
  if (stop) console.log(`not starting: ${stop}${chargeRisk() ? '' : '. Run with --force to start anyway.'}`);
  return !stop;
}

async function run(once, force) {
  lock();
  let worked = 0;
  let held = false;
  // An empty queue costs nothing: the limits are only read when there is something to start.
  if (list('wip').length || list('todo').length) {
    // The Mac is kept from idle sleep for as long as this run lives. A closed lid still sleeps.
    spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' }).on('error', () => {});
    const probe = await probeUsage();
    if (probe) console.log(`usage check failed: ${probe}`);
  }
  for (;;) {
    if (!list('wip').length && !list('todo').length) break;
    if (!mayStart(force)) {
      held = true;
      break;
    }
    const left = list('wip')[0];
    if (!left) await triage();
    const next = left ?? queue().find((t) => !t.waits.length);
    if (!next) break;
    await work(next);
    worked++;
    if (once) break;
  }
  const counts = STATES.slice(1).map((s) => `${list(s).length} ${s}`).join(', ');
  console.log(`\n${worked} task${worked === 1 ? '' : 's'} worked. ${counts}`);
  const stuck = queue().filter((t) => t.waits.length);
  for (const t of stuck) console.log(`  ${t.slug} waits on ${t.waits.join(', ')}`);
  if (worked || held) notify(`${worked} worked${held ? ', stopped at the usage line' : ''}: ${counts}`);
  return held ? 3 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const s of STATES) mkdirSync(resolve(TASKS, s), { recursive: true });
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || cmd === 'status') status();
  else if (cmd === 'triage') {
    lock();
    const probe = await probeUsage();
    if (probe) console.log(`usage check failed: ${probe}`);
    if (!mayStart(rest.includes('--force'))) process.exit(3);
    await triage();
  } else if (cmd === 'run') process.exit(await run(rest.includes('--once'), rest.includes('--force')));
  else {
    console.error('usage: node scripts/tasks.mjs [status | run [--once] [--force] | triage [--force]]');
    process.exit(1);
  }
  process.exit(0);
}

// Kept for a test or a one-off cleanup.
export function removeWorktree(slug) {
  const dir = resolve(WORKTREES, slug);
  git(['worktree', 'remove', '--force', dir]);
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
}
