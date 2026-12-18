import { describe, expect, it } from 'vitest';
import { loadContent } from './content/format';
import { STARTING_KIT_FORMAT } from './content/starting-kits';
import { countOf, createGrid } from './inventory/grid';
import { deleteMail, mailWaiting, readMail, sendMail, takeMail } from './mail';
import { checkProfile, PROFILE, PROFILE_FORMAT, newProfile, type Profile } from './profile';
import { createItem } from './sim/create-item';
import { TEST_ITEMS as items } from './sim/test-items';

const kit = loadContent(
  STARTING_KIT_FORMAT,
  { formatVersion: 1, id: 'test', money: 100, gear: {}, carried: [], stash: [] },
  'test.json',
);

function profile(): Profile {
  return loadContent(PROFILE_FORMAT, JSON.parse(JSON.stringify(newProfile(items, kit))), 'p');
}

const stashCount = (p: Profile, id: string): number =>
  p.stash.reduce((n, g) => n + countOf(g, id), 0);

describe('mail', () => {
  it('sends messages with new ids, unread, and counts what waits', () => {
    const p = profile();
    expect(mailWaiting(p)).toBe(0);
    const a = sendMail(p, { at: 1, title: 'Hello', text: 'Just a note.' });
    const b = sendMail(p, {
      at: 2,
      title: 'Rounds back',
      text: '30 rounds.',
      items: [createItem(items, 'round', 30)],
    });
    expect([a, b]).toEqual(['m-1', 'm-2']);
    expect(mailWaiting(p)).toBe(2);
    expect(readMail(p, a)).toBeNull();
    // Read, but b still has something to take.
    expect(mailWaiting(p)).toBe(1);
    expect(checkProfile(items, p)).toBeNull();
    // It survives the profile's shape check, as saved.
    expect(loadContent(PROFILE_FORMAT, JSON.parse(JSON.stringify(p)), 'p').mail).toHaveLength(2);
  });

  it('takes everything into the stash, money too, and reads the message', () => {
    const p = profile();
    const id = sendMail(p, {
      at: 1,
      title: 'Back',
      text: 'x',
      items: [createItem(items, 'watch'), createItem(items, 'round', 20)],
      money: 500,
    });
    expect(takeMail(p, items, id)).toEqual({ money: 500, items: 2, left: 0 });
    expect(p.money).toBe(600);
    expect(stashCount(p, 'watch')).toBe(1);
    expect(stashCount(p, 'round')).toBe(20);
    expect(p.mail![0]).toMatchObject({ items: [], money: 0, read: true });
    expect(takeMail(p, items, id)).toBe('nothing left to take');
    expect(deleteMail(p, id)).toBeNull();
    expect(p.mail).toBeUndefined();
  });

  it('takes one item by its index, leaving the rest', () => {
    const p = profile();
    const id = sendMail(p, {
      at: 1,
      title: 'Back',
      text: 'x',
      items: [createItem(items, 'watch'), createItem(items, 'round', 20)],
      money: 50,
    });
    expect(takeMail(p, items, id, 1)).toEqual({ money: 0, items: 1, left: 0 });
    expect(p.mail![0]!.items.map((i) => i.item)).toEqual(['watch']);
    expect(p.mail![0]!.money).toBe(50);
    expect(takeMail(p, items, id, 5)).toBe('no such item in the message');
    expect(deleteMail(p, id)).toBe('take what’s in it first');
  });

  it('takes what fits and leaves the rest, refusing only when nothing fits', () => {
    const p = profile();
    // A one-cell stash: room for the watch, not for the rifle.
    p.stash = [createGrid(1, 1, true)];
    const id = sendMail(p, {
      at: 1,
      title: 'Back',
      text: 'x',
      items: [createItem(items, 'rifle'), createItem(items, 'watch')],
    });
    expect(takeMail(p, items, id)).toEqual({ money: 0, items: 1, left: 1 });
    expect(p.mail![0]!.items.map((i) => i.item)).toEqual(['rifle']);
    expect(takeMail(p, items, id)).toBe('no room in the stash');
    expect(p.mail![0]!.items).toHaveLength(1);
  });

  it('takes more than a stack a stack at a time, leaving what has no room (a migration’s rounds)', () => {
    const p = profile();
    const id = sendMail(p, {
      at: 1,
      title: 'Rounds',
      text: 'x',
      items: [{ item: 'shell', count: 50 }],
    });
    // Mail may hold more than a stack: only taking it splits it.
    expect(checkProfile(items, p)).toBeNull();
    // Two cells: two stacks of 20 shells go in, the last 10 stay.
    p.stash = [createGrid(2, 1, true)];
    expect(takeMail(p, items, id)).toEqual({ money: 0, items: 1, left: 1 });
    expect(stashCount(p, 'shell')).toBe(40);
    expect(p.stash[0]!.items.map((s) => s.item.count)).toEqual([20, 20]);
    expect(p.mail![0]!.items).toEqual([{ item: 'shell', count: 10 }]);
  });

  it('takes money up to the limit and leaves the rest', () => {
    const p = profile();
    p.money = PROFILE.maxMoney - 10;
    const id = sendMail(p, { at: 1, title: 'Back', text: 'x', money: 25 });
    expect(takeMail(p, items, id)).toEqual({ money: 10, items: 0, left: 0 });
    expect(p.mail![0]!.money).toBe(15);
    expect(takeMail(p, items, id)).toBe('your money is at its limit');
  });

  it('refuses a message that isn’t there', () => {
    const p = profile();
    expect(takeMail(p, items, 'm-9')).toBe('no such message');
    expect(readMail(p, 'm-9')).toBe('no such message');
    expect(deleteMail(p, 'm-9')).toBe('no such message');
  });
});
