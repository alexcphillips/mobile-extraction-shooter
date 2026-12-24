// Task names, from the title typed on the board or a file dropped in by hand, through the
// runner's own code (scripts/tasks.mjs) on a scratch tasks folder.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, expect, it, vi } from 'vitest';
import { EMPTY, withOps } from './queue';

const dir = mkdtempSync(join(tmpdir(), 'tasks-names-'));
process.env.TASKS_DIR = dir;
const { STATES, freeSlug, list, move, separateNames, slugOf } = await import('../../../scripts/tasks.mjs');

const put = (path, text = 'x\n') => writeFileSync(join(dir, path), text);
const read = (path) => readFileSync(join(dir, path), 'utf8');
beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  for (const s of STATES) {
    rmSync(join(dir, s), { recursive: true, force: true });
    mkdirSync(join(dir, s));
  }
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const LONG = `${'a'.repeat(59)} tail`; // cut to length right after a dash

it('makes a usable name of anything typed', () => {
  expect(freeSlug('  Fix   the  big bug ', 60)).toBe('fix-the-big-bug');
  expect(freeSlug('Fix v1.2 loot/vendor crash', 60)).toBe('fix-v1-2-loot-vendor-crash');
  for (const name of ['', '   ', '???', '日本語']) expect(freeSlug(name, 60)).toBe('task');
  expect(slugOf('!!!.md')).toBe('task');
});

it('gives a name the file keeps when read back, so a second task never lands on the first', () => {
  for (const name of [LONG, 'Fix it', '???']) {
    const first = freeSlug(name, 60);
    expect(slugOf(`${first}.md`)).toBe(first);
    put(`todo/${first}.md`);
    expect(freeSlug(name, 60)).toBe(`${first}-2`);
  }
});

it('is previewed on the phone under the name the Mac gives it', () => {
  for (const title of ['  Fix   the  bug ', 'Fix v1.2 a/b', '???', LONG]) {
    const op = { id: '1', at: 1, type: 'create', args: { title, text: 'x', state: 'todo' } };
    expect(withOps(EMPTY, [op]).states.todo[0].slug).toBe(freeSlug(title, 60));
  }
});

it('renames a file dropped in under a name another task has, and only that one', () => {
  put('done/again.md', 'old\n');
  put('todo/again.md', 'new\n');
  put('todo/Fix it.md', 'spaced\n');
  put('todo/fix-it.md', '---\norder: 1\n---\ntriaged\n');
  put('todo/Spaced only.md');
  put('blocked/worked.md');
  separateNames();
  expect(readdirSync(join(dir, 'todo')).sort()).toEqual(['Spaced only.md', 'again-2.md', 'fix-it-2.md', 'fix-it.md']);
  expect(read('todo/fix-it-2.md')).toBe('spaced\n');
  expect(read('done/again.md')).toBe('old\n');
  const slugs = STATES.flatMap((s) => list(s).map((t) => t.slug));
  expect(new Set(slugs).size).toBe(slugs.length);
});

it('never moves a task onto another file', () => {
  put('done/again.md', 'old\n');
  put('todo/again.md', 'new\n');
  expect(() => move(list('todo')[0], 'done', 'you')).toThrow('already holds');
  move(list('todo')[0], 'done');
  expect([read('done/again.md'), read('done/again-2.md')]).toEqual(['new\n', 'old\n']);
});
