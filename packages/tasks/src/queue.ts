// What the phone may ask for, and how the board looks before the Mac has done it. The Mac
// owns the task files: the Worker only holds the Mac's last picture of them (a snapshot)
// and the requests made since (ops), and shows the picture with those requests laid over
// it, marked as waiting.

export const STATES = ['backlog', 'todo', 'wip', 'blocked', 'done'] as const;

export interface Card {
  file: string;
  slug: string;
  state: string;
  body: string;
  /** Asked for from the phone, not yet done on the Mac. */
  pending?: boolean;
  [key: string]: unknown;
}

export interface Snapshot {
  states: Record<string, Card[]>;
  events: unknown[];
  runner: { running: boolean; here: boolean; log: string[]; held: boolean; requested?: string | null };
  usage: unknown;
  /** The Mac's "keep awake" switch. Missing from a board too old to have one. */
  awake?: { on: boolean; pending?: boolean };
}

export type OpType = 'create' | 'move' | 'save' | 'model' | 'answer' | 'run' | 'stop' | 'awake';
/** The models a task may be given, the default first: scripts/tasks.mjs holds the same list. */
export const MODELS = ['claude-opus-5-6', 'claude-fable-5-2'];

export interface Op {
  id: string;
  at: number;
  type: OpType;
  args: Record<string, unknown>;
}

export const EMPTY: Snapshot = {
  states: { backlog: [], todo: [], wip: [], blocked: [], done: [] },
  events: [],
  runner: { running: false, here: false, log: [], held: false },
  usage: null,
};

const FILE = /^[^/\\]{1,120}\.(md|txt)$/;
const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

/**
 * A request's arguments cut down to the fields its kind takes, or why it is refused. The
 * Mac's board checks each again when it applies it (scripts/tasks-board.mjs): this keeps
 * junk out of the queue.
 */
export function cleanOp(type: string, a: Record<string, unknown>): { args: Record<string, unknown> } | { error: string } {
  switch (type) {
    case 'create':
      if (!str(a.text, 50_000) || !a.text.trim()) return { error: 'the task is empty or too long' };
      if (a.state !== 'todo' && a.state !== 'backlog') return { error: 'a new task goes to todo or backlog' };
      return { args: { text: a.text, title: typeof a.title === 'string' ? a.title.slice(0, 120) : '', state: a.state, model: MODELS.includes(a.model as string) ? a.model : MODELS[0] } };
    case 'move':
      if (!str(a.file, 130) || !FILE.test(a.file)) return { error: 'no such task' };
      if (!['backlog', 'todo', 'blocked', 'done'].includes(a.from as string)) return { error: 'a task being worked moves when its run ends' };
      if (!['backlog', 'todo', 'done'].includes(a.to as string)) return { error: 'a task cannot be moved there by hand' };
      return { args: { file: a.file, from: a.from, to: a.to } };
    case 'save':
      if (!str(a.file, 130) || !FILE.test(a.file)) return { error: 'no such task' };
      if (!['backlog', 'todo', 'blocked', 'done'].includes(a.state as string)) return { error: 'a task being worked cannot be edited' };
      if (!str(a.body, 100_000)) return { error: 'the text is too long' };
      return { args: { file: a.file, state: a.state, body: a.body } };
    case 'model':
      if (!str(a.file, 130) || !FILE.test(a.file)) return { error: 'no such task' };
      if (!['backlog', 'todo', 'blocked', 'done'].includes(a.state as string)) return { error: 'a task being worked keeps its model' };
      if (!MODELS.includes(a.model as string)) return { error: 'no such model' };
      return { args: { file: a.file, state: a.state, model: a.model } };
    case 'answer': {
      if (!str(a.file, 130) || !FILE.test(a.file)) return { error: 'no such task' };
      const answers = Array.isArray(a.answers) ? a.answers : [];
      if (answers.length > 30 || !answers.every((x) => str(x, 10_000))) return { error: 'the answers are too long' };
      return { args: { file: a.file, answers } };
    }
    case 'run':
      return { args: { once: a.once === true, force: a.force === true } };
    case 'stop':
      return { args: {} };
    case 'awake':
      if (typeof a.on !== 'boolean') return { error: 'on or off?' };
      return { args: { on: a.on } };
    default:
      return { error: 'not found' };
  }
}

// The two below repeat scripts/tasks.mjs and scripts/tasks-board.mjs, for the preview only:
// the Mac names the file and writes the answers itself when it applies the request.
function freeSlug(name: string, max: number, taken: Set<string>): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-/, '')
      .slice(0, max)
      .replace(/-$/, '') || 'task';
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

function withAnswers(body: string, answers: string[]): string {
  const at = body.lastIndexOf('## Blocked');
  if (at < 0) return body;
  let i = 0;
  return (
    body.slice(0, at) +
    body.slice(at).replace(/^( {2}- Answer:).*$/gm, (line: string, head: string) => {
      const a = (answers[i++] ?? '').replace(/\s*\n\s*/g, ' ').trim();
      return a ? `${head} ${a}` : line;
    })
  );
}

/** A short line for the "waiting for the Mac" list. */
export function labelOf(op: Op): string {
  const name = String(op.args.file ?? '').replace(/\.(md|txt)$/, '');
  switch (op.type) {
    case 'create':
      return `new task in ${String(op.args.state)}`;
    case 'move':
      return `${name} to ${String(op.args.to)}`;
    case 'save':
      return `edit ${name}`;
    case 'model':
      return `${name} on ${String(op.args.model) === MODELS[1] ? 'Fable 5.2' : 'Opus 5.6'}`;
    case 'answer':
      return `answers for ${name}`;
    case 'run':
      return op.args.force ? 'run (past the usage line)' : op.args.once ? 'run one task' : 'run the queue';
    case 'stop':
      return 'stop the run';
    case 'awake':
      return op.args.on ? 'keep the Mac awake' : 'let the Mac sleep';
  }
}

/** The snapshot with the waiting requests laid over it. */
export function withOps(snapshot: Snapshot, ops: Op[]): Snapshot {
  const states: Record<string, Card[]> = {};
  for (const s of STATES) states[s] = (snapshot.states[s] ?? []).map((c) => ({ ...c }));
  const runner = { ...snapshot.runner, requested: null as string | null };
  let awake = snapshot.awake;
  const take = (state: unknown, file: unknown): Card | undefined => {
    const list = states[state as string];
    const i = list?.findIndex((c) => c.file === file) ?? -1;
    return i < 0 ? undefined : list!.splice(i, 1)[0];
  };
  const taken = new Set(Object.values(states).flatMap((cards) => cards.map((c) => c.slug)));
  for (const op of ops) {
    const a = op.args;
    if (op.type === 'create') {
      const title = String(a.title ?? '').trim();
      const text = String(a.text).trim();
      const slug = freeSlug(title || text.split(/\s+/).slice(0, 7).join(' '), 60, taken);
      taken.add(slug);
      states[a.state as string]!.push({
        file: `${slug}.md`,
        slug,
        state: a.state as string,
        body: `${title ? `# ${title}\n\n` : ''}${text}\n`,
        order: null,
        branch: null,
        model: a.model === MODELS[0] ? null : (a.model as string),
        changed: op.at,
        trail: [],
        waits: [],
        pending: true,
      });
    } else if (op.type === 'move' || op.type === 'answer') {
      const from = op.type === 'answer' ? 'blocked' : a.from;
      const to = op.type === 'answer' ? 'todo' : (a.to as string);
      const card = take(from, a.file);
      if (!card) continue;
      if (op.type === 'answer') card.body = withAnswers(card.body, a.answers as string[]);
      states[to]!.push({ ...card, state: to, questions: [], waits: [], review: undefined, pending: true });
    } else if (op.type === 'save') {
      const card = states[a.state as string]?.find((c) => c.file === a.file);
      if (card) Object.assign(card, { body: a.body, pending: true });
    } else if (op.type === 'model') {
      const card = states[a.state as string]?.find((c) => c.file === a.file);
      if (card) Object.assign(card, { model: a.model === MODELS[0] ? null : a.model, pending: true });
    } else if (op.type === 'run') runner.requested = labelOf(op);
    else if (op.type === 'stop') runner.requested = runner.running ? labelOf(op) : null;
    else if (op.type === 'awake') awake = { on: a.on === true, pending: true };
  }
  return { ...snapshot, states, runner, ...(awake ? { awake } : {}) };
}
