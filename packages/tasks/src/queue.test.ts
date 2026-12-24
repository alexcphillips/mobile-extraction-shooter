import { describe, expect, it } from 'vitest';
import { EMPTY, cleanOp, withOps, type Op, type Snapshot } from './queue';

const op = (type: Op['type'], args: Record<string, unknown>): Op => ({ id: type, at: 1, type, args });
const BLOCKED = 'Timer is wrong.\n\n## Blocked by the agent (2026-01-01)\n- Server or client clock?\n  - Answer: \n- Is a jump fine?\n  - Answer: \n';
const snapshot: Snapshot = {
  ...EMPTY,
  states: {
    ...EMPTY.states,
    todo: [{ file: 'a.md', slug: 'a', state: 'todo', body: 'A\n' }],
    blocked: [{ file: 'timer.md', slug: 'timer', state: 'blocked', body: BLOCKED, questions: [{ q: 'x', a: '' }] }],
  },
};

describe('cleanOp', () => {
  it('keeps only the fields a request takes', () => {
    expect(cleanOp('create', { text: 'Fix it', state: 'todo', extra: 1 })).toEqual({
      args: { text: 'Fix it', title: '', state: 'todo', model: 'claude-opus-5-6' },
    });
    expect(cleanOp('run', { once: 'yes', force: true })).toEqual({ args: { once: false, force: true } });
  });

  it('takes the awake switch only as on or off', () => {
    expect(cleanOp('awake', { on: false, extra: 1 })).toEqual({ args: { on: false } });
    expect(cleanOp('awake', {})).toHaveProperty('error');
  });

  it('refuses what the board itself would never send', () => {
    expect(cleanOp('create', { text: '  ', state: 'todo' })).toHaveProperty('error');
    expect(cleanOp('create', { text: 'x', state: 'wip' })).toHaveProperty('error');
    expect(cleanOp('move', { file: '../../etc/passwd.md', from: 'todo', to: 'done' })).toHaveProperty('error');
    expect(cleanOp('move', { file: 'a.md', from: 'wip', to: 'done' })).toHaveProperty('error');
    expect(cleanOp('move', { file: 'a.md', from: 'todo', to: 'wip' })).toHaveProperty('error');
    expect(cleanOp('save', { file: 'a.md', state: 'wip', body: 'x' })).toHaveProperty('error');
    expect(cleanOp('answer', { file: 'a.md', answers: [1] })).toHaveProperty('error');
    expect(cleanOp('shell', {})).toEqual({ error: 'not found' });
  });
});

describe('withOps', () => {
  it('shows a new task as waiting for the Mac', () => {
    const { states } = withOps(snapshot, [op('create', { text: 'Fix the fee rounding', title: '', state: 'todo' })]);
    expect(states.todo).toHaveLength(2);
    expect(states.todo![1]).toMatchObject({ slug: 'fix-the-fee-rounding', pending: true, body: 'Fix the fee rounding\n' });
  });

  it('names new tasks apart from the ones there, so a move of one cannot reach another', () => {
    const add = op('create', { text: 'x', title: ' A ', state: 'todo' });
    expect(withOps(snapshot, [add, add]).states.todo!.map((c) => c.file)).toEqual(['a.md', 'a-2.md', 'a-3.md']);
  });

  it('shows an answered task back in todo with its answers written in', () => {
    const { states } = withOps(snapshot, [op('answer', { file: 'timer.md', answers: ['Server', 'Yes\nfine'] })]);
    expect(states.blocked).toHaveLength(0);
    const card = states.todo!.find((c) => c.file === 'timer.md')!;
    expect(card.pending).toBe(true);
    expect(card.body).toContain('  - Answer: Server\n');
    expect(card.body).toContain('  - Answer: Yes fine\n');
  });

  it('moves and edits, and skips a task the Mac has since moved', () => {
    const { states } = withOps(snapshot, [
      op('move', { file: 'a.md', from: 'todo', to: 'backlog' }),
      op('save', { file: 'a.md', state: 'backlog', body: 'A2\n' }),
      op('move', { file: 'gone.md', from: 'todo', to: 'done' }),
    ]);
    expect(states.todo).toHaveLength(0);
    expect(states.backlog).toEqual([expect.objectContaining({ file: 'a.md', state: 'backlog', body: 'A2\n', pending: true })]);
  });

  it('shows the awake switch as asked for, and as the Mac has it otherwise', () => {
    const held = { ...snapshot, awake: { on: true } };
    expect(withOps(held, []).awake).toEqual({ on: true });
    expect(withOps(held, [op('awake', { on: false })]).awake).toEqual({ on: false, pending: true });
  });

  it('shows a run as asked for, and leaves the snapshot itself alone', () => {
    const shown = withOps(snapshot, [op('run', { once: true, force: false })]);
    expect(shown.runner.requested).toBe('run one task');
    expect(snapshot.runner).not.toHaveProperty('requested');
    expect(snapshot.states.todo).toHaveLength(1);
  });
});
