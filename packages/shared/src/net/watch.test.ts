import { describe, expect, it } from 'vitest';
import { maySwap, watchSeat, watchable } from './watch';

/** Ana and Bob are a party; Cas is on his own; Dee was never in this raid. */
const members = { ana: 'party:1', bob: 'party:1', cas: 'solo:c' };
const outOf =
  (...gone: string[]) =>
  (a: string) =>
    gone.includes(a);
const ask = (watcher: string, target: string | null, party: string[] = []) => ({
  watcher,
  target,
  party,
});

describe('who may watch whom (Phase 7)', () => {
  it('seats a friend from the menu on the one they asked for, with no swapping', () => {
    const seat = watchSeat(members, outOf(), ask('dee', 'ana'));
    expect(seat).toEqual({ target: 'ana', mate: false });
    expect(maySwap(members, outOf(), seat as never, 'bob')).toBe(false);
    expect(watchSeat(members, outOf(), ask('dee', 'eve'))).toBe('not-there');
    // Never in this raid and naming no one: there is no group of theirs to watch.
    expect(watchSeat(members, outOf(), ask('dee', null))).toBe('not-there');
    // Their friend is out: nothing to watch, and no one else's view instead.
    expect(watchSeat(members, outOf('ana'), ask('dee', 'ana'))).toBe('ended');
  });

  it('refuses anyone still playing in the raid, even on their own party', () => {
    expect(watchSeat(members, outOf(), ask('bob', 'ana'))).toBe('in-raid');
    expect(watchSeat(members, outOf(), ask('cas', 'ana'))).toBe('in-raid');
  });

  it('refuses a view of another side: to one who was in the raid, or whose party is', () => {
    // Cas died to them and is their friend: still not his to watch.
    expect(watchSeat(members, outOf('cas'), ask('cas', 'ana'))).toBe('other-side');
    // Dee is on the menu, in a party with Cas, who is alive in this raid.
    expect(watchSeat(members, outOf(), ask('dee', 'ana', ['dee', 'cas']))).toBe('other-side');
    // In a party with Bob, on Ana's side: fine.
    expect(watchSeat(members, outOf(), ask('dee', 'ana', ['dee', 'bob']))).toEqual({
      target: 'ana',
      mate: false,
    });
  });

  it('lets a dead party mate watch whoever of the party is left, and swap between them', () => {
    const three = { ...members, eve: 'party:1' };
    const out = outOf('ana');
    const seat = watchSeat(three, out, ask('ana', null));
    expect(seat).toEqual({ target: 'bob', mate: true });
    expect(watchable(three, out, 'party:1')).toEqual(['bob', 'eve']);
    expect(maySwap(three, out, seat as never, 'eve')).toBe(true);
    expect(maySwap(three, out, seat as never, 'cas')).toBe(false);
    expect(maySwap(three, out, seat as never, 'ana')).toBe(false);
    // Asked for one who is out too: the next of the party.
    expect(watchSeat(three, outOf('ana', 'bob'), ask('ana', 'bob'))).toEqual({
      target: 'eve',
      mate: true,
    });
    expect(watchSeat(three, outOf('ana', 'bob', 'eve'), ask('ana', null))).toBe('ended');
  });
});
