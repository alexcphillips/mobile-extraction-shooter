import { describe, expect, it } from 'vitest';
import { QUEUE, matchQueue, type Waiting } from './queue';

const solo = (id: string, since: number): Waiting => ({
  group: id,
  accounts: [id],
  size: 1,
  since,
});
const party = (id: string, accounts: string[], size: number, since: number): Waiting => ({
  group: id,
  accounts,
  size,
  since,
});

describe('matchQueue', () => {
  it('starts a lone player on the timer, not before', () => {
    const q = [solo('a', 0)];
    expect(matchQueue(q, 8, QUEUE.waitMs - 1)).toEqual({ matches: [], next: QUEUE.waitMs });
    expect(matchQueue(q, 8, QUEUE.waitMs).matches.map((m) => m.map((w) => w.group))).toEqual([
      ['a'],
    ]);
  });

  it('puts two parties in one raid, each whole', () => {
    const q = [party('p1', ['a', 'b'], 2, 0), party('p2', ['c', 'd', 'e'], 3, 1000)];
    const { matches } = matchQueue(q, 8, QUEUE.waitMs);
    expect(matches).toHaveLength(1);
    expect(matches[0]!.map((w) => w.accounts)).toEqual([
      ['a', 'b'],
      ['c', 'd', 'e'],
    ]);
  });

  it('starts at once when full: no more groups than spawns', () => {
    const q = ['a', 'b', 'c', 'd'].map((id, i) => solo(id, i));
    const { matches, next } = matchQueue(q, 3, 10);
    expect(matches.map((m) => m.map((w) => w.group))).toEqual([['a', 'b', 'c']]);
    expect(next).toBe(3 + QUEUE.waitMs);
  });

  it('lets a forming party go before the raid it queued for starts', () => {
    expect(QUEUE.groupMs).toBeLessThan(QUEUE.waitMs);
  });

  it('holds a party for its members, then lets it go as it is', () => {
    const q = [party('p', ['a'], 2, 0), solo('b', 0)];
    // b goes on its own timer; the party waits for its second member.
    const early = matchQueue(q, 8, QUEUE.groupMs - 1);
    expect(early.matches).toEqual([]);
    expect(early.next).toBe(QUEUE.groupMs);
    const late = matchQueue(q, 8, QUEUE.waitMs);
    expect(late.matches[0]!.map((w) => w.group).sort()).toEqual(['b', 'p']);
  });

  it('never puts more than the most players in one raid', () => {
    const q = [0, 1, 2].map((i) => party(`p${i}`, [`${i}a`, `${i}b`, `${i}c`, `${i}d`], 4, i));
    const { matches } = matchQueue(q, 8, QUEUE.waitMs + 10);
    expect(matches.map((m) => m.reduce((n, w) => n + w.accounts.length, 0))).toEqual([8, 4]);
  });
});
