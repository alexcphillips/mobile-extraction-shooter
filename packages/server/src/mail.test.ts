import { describe, expect, it } from 'vitest';
import { addItem, countOf, createItem, sendMail } from '@mes/shared';
import { loadItems } from './content';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';

const items = loadItems();

/** A player with an empty first page and one message holding two bandages and money. */
async function withMail() {
  const client = new TestClient(testEnv());
  await client.register();
  await client.editProfile((p) => {
    p.stash[0]!.items = [];
    sendMail(p, {
      at: 1,
      title: 'Returned',
      text: 'Here.',
      items: [createItem(items, 'bandage'), createItem(items, 'bandage')],
      money: 500,
    });
  });
  return client;
}

describe('mail', () => {
  it('takes one item, then the rest with the money, once per version', async () => {
    const client = await withMail();
    let me = await client.ok('GET', '/profile');
    const id = me.profile.mail![0]!.id;
    const money = me.profile.money;
    me = await client.ok('POST', '/mail/take', { version: me.version, id, index: 0 });
    expect(countOf(me.profile.stash[0]!, 'bandage')).toBe(1);
    expect(me.profile.mail![0]!.items).toHaveLength(1);
    expect(me.profile.money).toBe(money);
    const stale = await client.fails('POST', '/mail/take', { version: me.version - 1, id });
    expect(stale.error).toBe('stale');
    me = await client.ok('POST', '/mail/take', { version: me.version, id });
    expect(countOf(me.profile.stash[0]!, 'bandage')).toBe(2);
    expect(me.profile.money).toBe(money + 500);
    expect(me.profile.mail![0]).toMatchObject({ items: [], money: 0, read: true });
    me = await client.ok('POST', '/mail/delete', { version: me.version, id });
    expect(me.profile.mail).toBeUndefined();
  });

  it('refuses deleting a message with things left in it, and reads one', async () => {
    const client = await withMail();
    let me = await client.ok('GET', '/profile');
    const id = me.profile.mail![0]!.id;
    const kept = await client.fails('POST', '/mail/delete', { version: me.version, id });
    expect(kept.error).toBe('invalid');
    me = await client.ok('POST', '/mail/read', { version: me.version, id });
    expect(me.profile.mail![0]!.read).toBe(true);
  });

  it('mails an item that grew past its spot when the stash is full, and PUT still saves', async () => {
    const client = new TestClient(testEnv());
    await client.register();
    await client.editProfile((p) => {
      // Every page full of bandages, and a `vein-finder` (1×2) over the first, as saved when it was 1×1.
      for (const page of p.stash) {
        page.items = [];
        for (;;) if (addItem(items, page, createItem(items, 'bandage')) > 0) break;
      }
      p.stash[0]!.items.push({ x: 0, y: 0, rotated: false, item: createItem(items, 'vein-finder') });
    });
    const me = await client.ok('GET', '/profile');
    expect(me.profile.stash.some((g) => countOf(g, 'vein-finder') > 0)).toBe(false);
    const sent = me.profile.mail!.at(-1)!;
    expect(sent.items.map((i) => i.item)).toEqual(['vein-finder']);
    // The same message on every read until a write, so the client's copy matches.
    const again = await client.ok('GET', '/profile');
    expect(again.profile.mail).toEqual(me.profile.mail);
    await client.ok('PUT', '/profile', { version: me.version, profile: me.profile });
  });

  it("dates a migration's Mail by the last save, so reads agree and PUT still saves", async () => {
    const client = new TestClient(testEnv());
    await client.register();
    await client.editProfile((p) => {
      // Stored before 28 → 29: a loose magazine, which that migration sells through Mail.
      (p as { formatVersion: number }).formatVersion = 28;
      p.stash[0]!.items = [
        { x: 0, y: 0, rotated: false, item: { item: 'm9a3-mag', count: 1 } as never },
      ];
    });
    const me = await client.ok('GET', '/profile');
    expect(me.profile.mail).toHaveLength(1);
    await new Promise((r) => setTimeout(r, 5));
    const again = await client.ok('GET', '/profile');
    expect(again.profile.mail).toEqual(me.profile.mail);
    await client.ok('PUT', '/profile', { version: me.version, profile: me.profile });
  });

  it('refuses Mail changes through PUT /profile and takes while in a raid', async () => {
    const client = await withMail();
    const me = await client.ok('GET', '/profile');
    const id = me.profile.mail![0]!.id;
    const changed = { ...me.profile, mail: [] };
    const put = await client.fails('PUT', '/profile', { version: me.version, profile: changed });
    expect(put.error).toBe('invalid');
    await client.ok('POST', '/raids', { raid: 'calder' });
    const now = await client.ok('GET', '/profile');
    const inRaid = await client.fails('POST', '/mail/take', { version: now.version, id });
    expect(inRaid.error).toBe('in-raid');
  });
});
